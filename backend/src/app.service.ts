import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import OpenAI from 'openai';
import { toFile } from 'openai/uploads';
import { PrismaService } from './prisma.service';

@Injectable()
export class AppService implements OnModuleInit {
  private readonly sourceMap: Record<string, string> = {
    'American Kennel Club': 'https://www.akc.org',
    PetMD: 'https://www.petmd.com',
    ASPCA: 'https://www.aspca.org',
    'VCA Animal Hospitals': 'https://www.vcahospitals.com',
  };
  private readonly chatHistory = new Map<
    string,
    Array<{ role: 'user' | 'assistant'; content: string }>
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async onModuleInit() {
    const adminEmail = 'admin@petcare.local';
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await this.prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        fullName: 'System Admin',
        role: Role.ADMIN,
      },
      create: {
        fullName: 'System Admin',
        email: adminEmail,
        passwordHash: hashedPassword,
        role: Role.ADMIN,
      },
    });
  }

  getHealth() {
    return { status: 'ok', service: 'pet-care-api-prisma' };
  }

  async register(payload: {
    fullName: string;
    email: string;
    password: string;
  }) {
    const exists = await this.prisma.user.findUnique({
      where: { email: payload.email },
    });
    if (exists) {
      return { success: false, message: 'Email already registered.' };
    }

    const hashedPassword = await bcrypt.hash(payload.password, 10);
    const user = await this.prisma.user.create({
      data: {
        fullName: payload.fullName,
        email: payload.email,
        passwordHash: hashedPassword,
        role: Role.PET_OWNER,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        premium: true,
      },
    });

    return { success: true, user };
  }

  async login(payload: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({
      where: { email: payload.email },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const passwordValid = await bcrypt.compare(payload.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const token = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      success: true,
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        premium: user.premium,
      },
    };
  }

  async updateProfile(payload: { ownerId: string; fullName: string }) {
    await this.ensureOwner(payload.ownerId);
    const fullName = payload.fullName.trim();
    if (!fullName) {
      return { success: false, message: 'Full name is required.' };
    }
    const updated = await this.prisma.user.update({
      where: { id: payload.ownerId },
      data: { fullName },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        premium: true,
      },
    });
    return { success: true, user: updated };
  }

  async addPet(payload: {
    ownerId: string;
    name: string;
    species: string;
    breed: string;
    imageUrl?: string;
    weightKg?: number;
  }) {
    await this.ensureOwner(payload.ownerId);
    const imageUrl =
      payload.imageUrl?.trim() ||
      this.buildPetImageUrl(payload.species, payload.breed, payload.name);
    return this.prisma.pet.create({
      data: {
        ...payload,
        imageUrl,
      },
    });
  }

  async getPets(ownerId: string) {
    await this.ensureOwner(ownerId);
    const pets = await this.prisma.pet.findMany({ where: { ownerId } });
    return pets.map((pet) => ({
      ...pet,
      imageUrl:
        pet.imageUrl && !pet.imageUrl.includes('loremflickr.com')
          ? pet.imageUrl
          : this.buildPetImageUrl(pet.species, pet.breed, pet.name),
    }));
  }

  async editPet(
    petId: string,
    payload: {
      ownerId: string;
      name?: string;
      species?: string;
      breed?: string;
      imageUrl?: string;
      weightKg?: number;
    },
  ) {
    const pet = await this.ensurePet(petId);
    if (pet.ownerId !== payload.ownerId) {
      throw new NotFoundException('Pet not found.');
    }

    return this.prisma.pet.update({
      where: { id: petId },
      data: {
        name: payload.name,
        species: payload.species,
        breed: payload.breed,
        imageUrl:
          payload.imageUrl ??
          pet.imageUrl ??
          this.buildPetImageUrl(
            payload.species ?? pet.species,
            payload.breed ?? pet.breed,
            payload.name ?? pet.name,
          ),
        weightKg: payload.weightKg,
      },
    });
  }

  async deletePet(petId: string, ownerId: string) {
    const pet = await this.ensurePet(petId);
    if (pet.ownerId !== ownerId) {
      throw new NotFoundException('Pet not found.');
    }
    await this.prisma.pet.delete({ where: { id: petId } });
    return { success: true };
  }

  async addReminder(payload: { petId: string; title: string; remindAt: string }) {
    await this.ensurePet(payload.petId);
    return this.prisma.reminder.create({
      data: {
        petId: payload.petId,
        title: payload.title,
        remindAt: new Date(payload.remindAt),
      },
    });
  }

  async getReminders(ownerId: string) {
    await this.ensureOwner(ownerId);
    return this.prisma.reminder.findMany({
      where: { pet: { ownerId } },
      include: { pet: true },
    });
  }

  async deleteReminder(reminderId: string, ownerId: string) {
    await this.ensureOwner(ownerId);
    const reminder = await this.prisma.reminder.findUnique({
      where: { id: reminderId },
      include: { pet: true },
    });
    if (!reminder || reminder.pet.ownerId !== ownerId) {
      throw new NotFoundException('Reminder not found.');
    }

    await this.prisma.reminder.delete({ where: { id: reminderId } });
    return { success: true };
  }

  async chatWithAi(payload: {
    ownerId: string;
    message: string;
    imageDataUrl?: string;
  }) {
    const owner = await this.prisma.user.findFirst({
      where: { id: payload.ownerId, role: Role.PET_OWNER },
      select: { premium: true },
    });
    if (!owner) {
      throw new NotFoundException('Pet owner not found.');
    }
    if (!owner.premium) {
      return {
        success: false,
        message: 'AI chat is a premium feature. Please upgrade your plan.',
      };
    }
    if (!payload.message?.trim()) {
      return { success: false, message: 'Request is empty or invalid.' };
    }
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      const fallback =
        'AI service key is missing, running in safe fallback mode. Keep monitoring appetite, water intake, and energy level. For severe symptoms, contact a veterinarian.';
      const saved = await this.prisma.aIRequest.create({
        data: {
          ownerId: payload.ownerId,
          message: payload.message,
          response: fallback,
          suggestVet: true,
        },
      });
      return {
        success: true,
        validated: true,
        response: saved.response,
        veterinarianSuggestion: 'Please visit a nearby 24/7 veterinary clinic.',
      };
    }
    const client = new OpenAI({ apiKey });
    const prior = this.chatHistory.get(payload.ownerId) ?? [];
    const messages = [
      {
        role: 'system' as const,
        content:
          'Identify the user language and respond in that language. You are a friendly pet consultant. Keep answers concise (max 8-10 sentences). Use bullet points when helpful. Only mention source names, never invent URLs. Allowed sources: American Kennel Club, PetMD, ASPCA, VCA Animal Hospitals.',
      },
      ...prior,
      {
        role: 'user' as const,
        content: payload.imageDataUrl?.startsWith('data:image/')
          ? [
              { type: 'text' as const, text: payload.message.trim() },
              {
                type: 'image_url' as const,
                image_url: { url: payload.imageDataUrl },
              },
            ]
          : payload.message.trim(),
      },
    ] as any;

    let response = 'I could not generate a response right now.';
    try {
      const completion = await client.chat.completions.create({
        model: process.env.OPENAI_CHAT_MODEL || 'gpt-4.1',
        temperature: 0.3,
        max_tokens: 300,
        messages,
      });
      const rawAnswer =
        completion.choices[0]?.message?.content?.trim() ||
        'I could not generate a response right now.';
      response = this.injectLinks(rawAnswer);
    } catch {
      const lowerMessage = payload.message.toLowerCase();
      if (
        lowerMessage.includes('vomit') ||
        lowerMessage.includes('blood') ||
        lowerMessage.includes('seizure') ||
        lowerMessage.includes('not eating')
      ) {
        response =
          'Your message may indicate an urgent symptom. Please contact a veterinarian as soon as possible and keep your pet hydrated.';
      } else {
        response =
          'I am temporarily in fallback mode. Keep monitoring appetite, water intake, energy level, and bathroom routine, and share any specific symptom for targeted advice.';
      }
    }

    const nextHistory = [
      ...prior,
      { role: 'user' as const, content: payload.message.trim() },
      { role: 'assistant' as const, content: response },
    ].slice(-12);
    this.chatHistory.set(payload.ownerId, nextHistory);
    const lower = response.toLowerCase();
    const suggestVet =
      lower.includes('vet') ||
      lower.includes('veterinarian') ||
      lower.includes('emergency');

    const saved = await this.prisma.aIRequest.create({
      data: {
        ownerId: payload.ownerId,
        message: payload.message,
        response,
        suggestVet,
      },
    });

    return {
      success: true,
      validated: true,
      response: saved.response,
      veterinarianSuggestion: saved.suggestVet
        ? 'Please visit a nearby 24/7 veterinary clinic.'
        : null,
    };
  }

  async generateAiImage(payload: {
    ownerId: string;
    prompt: string;
    style?: string;
    sourceImageDataUrl?: string;
  }) {
    const owner = await this.prisma.user.findFirst({
      where: { id: payload.ownerId, role: Role.PET_OWNER },
    });
    if (!owner) {
      throw new NotFoundException('Pet owner not found.');
    }
    if (!owner.premium) {
      return { success: false, message: 'Image generation is premium only.' };
    }
    if (!payload.prompt?.trim()) {
      return { success: false, message: 'Prompt is required.' };
    }
    if (!payload.sourceImageDataUrl?.startsWith('data:image/')) {
      return { success: false, message: 'Pet image upload is required.' };
    }

    const style = payload.style?.trim() || 'anime';
    const prompt = `${payload.prompt.trim()}, ${style}, preserve key pet identity and facial details`;
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return {
        success: true,
        imageUrl: this.buildImageFallbackUrl(payload.prompt, style),
        prompt,
        style,
        sourceImageProvided: true,
        fallback: true,
      };
    }
    const client = new OpenAI({ apiKey });

    try {
      const base64Data = payload.sourceImageDataUrl.split(',')[1] ?? '';
      const imageBuffer = Buffer.from(base64Data, 'base64');
      const inputImage = await toFile(imageBuffer, 'pet.png', {
        type: 'image/png',
      });

      const result = await client.images.edit({
        model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
        prompt,
        image: inputImage,
        size: '1024x1024',
      });
      const b64 = result.data?.[0]?.b64_json;
      if (!b64) {
        return { success: false, message: 'Image generation returned empty data.' };
      }
      return {
        success: true,
        imageUrl: `data:image/png;base64,${b64}`,
        prompt,
        style,
        sourceImageProvided: true,
      };
    } catch {
      // If OpenAI image edit fails, keep feature usable with a deterministic fallback.
      return {
        success: true,
        imageUrl: this.buildImageFallbackUrl(payload.prompt, style),
        prompt,
        style,
        sourceImageProvided: true,
        fallback: true,
      };
    }
  }

  async getDailyActivities(ownerId: string, petId: string) {
    const pet = await this.ensurePet(petId);
    if (pet.ownerId !== ownerId) {
      throw new NotFoundException('Pet not found.');
    }
    const { start, end } = this.todayRange();
    const logs = await this.prisma.activityLog.findMany({
      where: {
        petId,
        note: 'daily-check',
        loggedAt: { gte: start, lt: end },
      },
    });
    const checkedSet = new Set(logs.map((log) => log.type));
    const types = ['mama', 'su', 'gezinti', 'temizlik'];
    return {
      date: start.toISOString().slice(0, 10),
      activities: types.map((type) => ({ type, checked: checkedSet.has(type) })),
    };
  }

  async toggleDailyActivity(payload: {
    ownerId: string;
    petId: string;
    activityType: string;
  }) {
    const pet = await this.ensurePet(payload.petId);
    if (pet.ownerId !== payload.ownerId) {
      throw new NotFoundException('Pet not found.');
    }
    const allowedTypes = new Set(['mama', 'su', 'gezinti', 'temizlik']);
    if (!allowedTypes.has(payload.activityType)) {
      return { success: false, message: 'Invalid activity type.' };
    }

    const { start, end } = this.todayRange();
    const existing = await this.prisma.activityLog.findFirst({
      where: {
        petId: payload.petId,
        type: payload.activityType,
        note: 'daily-check',
        loggedAt: { gte: start, lt: end },
      },
    });

    if (existing) {
      await this.prisma.activityLog.delete({ where: { id: existing.id } });
      return { success: true, checked: false };
    }

    await this.prisma.activityLog.create({
      data: {
        petId: payload.petId,
        type: payload.activityType,
        durationMin: 0,
        note: 'daily-check',
      },
    });
    return { success: true, checked: true };
  }

  async getDailyTracker(ownerId: string, petId: string) {
    const pet = await this.ensurePet(petId);
    if (pet.ownerId !== ownerId) {
      throw new NotFoundException('Pet not found.');
    }
    const entries = await this.prisma.activityLog.findMany({
      where: { petId, type: 'daily_tracker' },
      orderBy: { loggedAt: 'desc' },
      take: 20,
    });
    return {
      entries: entries.map((entry) => {
        const parsed = this.safeParseTrackerNote(entry.note);
        return {
          id: entry.id,
          loggedAt: entry.loggedAt,
          mood: parsed?.mood ?? 'normal',
          appetite: parsed?.appetite ?? 'normal',
          energy: parsed?.energy ?? 'normal',
          note: parsed?.note ?? '',
        };
      }),
    };
  }

  async addDailyTrackerEntry(payload: {
    ownerId: string;
    petId: string;
    mood: string;
    appetite: string;
    energy: string;
    note?: string;
  }) {
    const pet = await this.ensurePet(payload.petId);
    if (pet.ownerId !== payload.ownerId) {
      throw new NotFoundException('Pet not found.');
    }
    const safe = {
      mood: payload.mood || 'normal',
      appetite: payload.appetite || 'normal',
      energy: payload.energy || 'normal',
      note: payload.note?.trim() || '',
    };
    const saved = await this.prisma.activityLog.create({
      data: {
        petId: payload.petId,
        type: 'daily_tracker',
        durationMin: 0,
        note: JSON.stringify(safe),
      },
    });
    return { success: true, id: saved.id };
  }

  async updateDailyTrackerEntry(
    entryId: string,
    payload: {
      ownerId: string;
      mood: string;
      appetite: string;
      energy: string;
      note?: string;
    },
  ) {
    await this.ensureOwner(payload.ownerId);
    const entry = await this.prisma.activityLog.findUnique({
      where: { id: entryId },
      include: { pet: true },
    });
    if (!entry || entry.type !== 'daily_tracker' || entry.pet.ownerId !== payload.ownerId) {
      throw new NotFoundException('Tracker entry not found.');
    }
    const safe = {
      mood: payload.mood || 'normal',
      appetite: payload.appetite || 'normal',
      energy: payload.energy || 'normal',
      note: payload.note?.trim() || '',
    };
    await this.prisma.activityLog.update({
      where: { id: entryId },
      data: { note: JSON.stringify(safe) },
    });
    return { success: true };
  }

  async deleteDailyTrackerEntry(entryId: string, ownerId: string) {
    await this.ensureOwner(ownerId);
    const entry = await this.prisma.activityLog.findUnique({
      where: { id: entryId },
      include: { pet: true },
    });
    if (!entry || entry.type !== 'daily_tracker' || entry.pet.ownerId !== ownerId) {
      throw new NotFoundException('Tracker entry not found.');
    }
    await this.prisma.activityLog.delete({ where: { id: entryId } });
    return { success: true };
  }

  async getPetAlbum(ownerId: string, petId: string) {
    const pet = await this.ensurePet(petId);
    if (pet.ownerId !== ownerId) {
      throw new NotFoundException('Pet not found.');
    }
    const entries = await this.prisma.activityLog.findMany({
      where: { petId, type: 'pet_album' },
      orderBy: { loggedAt: 'desc' },
      take: 60,
    });
    return {
      entries: entries
        .map((entry) => {
          const parsed = this.safeParseAlbumNote(entry.note);
          if (!parsed?.imageDataUrl) return null;
          return {
            id: entry.id,
            loggedAt: entry.loggedAt,
            imageDataUrl: parsed.imageDataUrl,
            note: parsed.note ?? '',
          };
        })
        .filter(Boolean),
    };
  }

  async addPetAlbumEntry(payload: {
    ownerId: string;
    petId: string;
    imageDataUrl: string;
    note?: string;
  }) {
    const pet = await this.ensurePet(payload.petId);
    if (pet.ownerId !== payload.ownerId) {
      throw new NotFoundException('Pet not found.');
    }
    if (!payload.imageDataUrl?.startsWith('data:image/')) {
      return { success: false, message: 'Valid pet image is required.' };
    }
    const saved = await this.prisma.activityLog.create({
      data: {
        petId: payload.petId,
        type: 'pet_album',
        durationMin: 0,
        note: JSON.stringify({
          imageDataUrl: payload.imageDataUrl,
          note: payload.note?.trim() || '',
        }),
      },
    });
    return { success: true, id: saved.id };
  }

  async deletePetAlbumEntry(entryId: string, ownerId: string) {
    await this.ensureOwner(ownerId);
    const entry = await this.prisma.activityLog.findUnique({
      where: { id: entryId },
      include: { pet: true },
    });
    if (!entry || entry.type !== 'pet_album' || entry.pet.ownerId !== ownerId) {
      throw new NotFoundException('Album entry not found.');
    }
    await this.prisma.activityLog.delete({ where: { id: entryId } });
    return { success: true };
  }

  async activatePremium(payload: { ownerId: string; amount: number }) {
    await this.ensureOwner(payload.ownerId);
    const success = payload.amount >= 50;

    const payment = await this.prisma.payment.create({
      data: {
        ownerId: payload.ownerId,
        amount: payload.amount,
        status: success ? 'SUCCESS' : 'FAILED',
      },
    });

    if (success) {
      await this.prisma.user.update({
        where: { id: payload.ownerId },
        data: { premium: true },
      });
      return { success: true, message: 'Premium activated.', payment };
    }

    return { success: false, message: 'Payment failed.', payment };
  }

  async cancelPremium(payload: { ownerId: string }) {
    await this.ensureOwner(payload.ownerId);
    await this.prisma.user.update({
      where: { id: payload.ownerId },
      data: { premium: false },
    });
    return { success: true, message: 'Premium cancelled.' };
  }

  async findNearbyEmergencyPlaces(payload: {
    ownerId: string;
    lat: number;
    lon: number;
    radiusKm?: number;
  }) {
    await this.ensureOwner(payload.ownerId);
    const lat = Number(payload.lat);
    const lon = Number(payload.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return { success: false, message: 'Valid location is required.' };
    }
    const radiusMeters = Math.max(
      500,
      Math.min(20000, Math.round((payload.radiusKm ?? 5) * 1000)),
    );
    const overpassQuery = `
[out:json][timeout:20];
(
  node["amenity"="veterinary"](around:${radiusMeters},${lat},${lon});
  way["amenity"="veterinary"](around:${radiusMeters},${lat},${lon});
  node["healthcare"="veterinary"](around:${radiusMeters},${lat},${lon});
  way["healthcare"="veterinary"](around:${radiusMeters},${lat},${lon});
  node["office"="veterinary"](around:${radiusMeters},${lat},${lon});
  way["office"="veterinary"](around:${radiusMeters},${lat},${lon});
  node["shop"="pet"](around:${radiusMeters},${lat},${lon});
  way["shop"="pet"](around:${radiusMeters},${lat},${lon});
);
out center 50;
`;
    try {
      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: overpassQuery,
      });
      const data = (await response.json().catch(() => ({}))) as {
        elements?: Array<{
          id: number;
          type: string;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      let places = Array.isArray(data.elements)
        ? data.elements
        .map((el) => {
          const pLat = el.lat ?? el.center?.lat;
          const pLon = el.lon ?? el.center?.lon;
          if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return null;
          const latNum = pLat as number;
          const lonNum = pLon as number;
          const isVet =
            el.tags?.amenity === 'veterinary' ||
            el.tags?.healthcare === 'veterinary' ||
            el.tags?.office === 'veterinary';
          const kind = isVet ? 'veterinary' : 'petshop';
          const name = el.tags?.name || (kind === 'veterinary' ? 'Veterinary Clinic' : 'Pet Shop');
          const address =
            el.tags?.['addr:street'] && el.tags?.['addr:housenumber']
              ? `${el.tags['addr:street']} ${el.tags['addr:housenumber']}`
              : el.tags?.['addr:street'] || el.tags?.['addr:full'] || 'Address unavailable';
          return {
            id: `${el.type}-${el.id}`,
            kind,
            name,
            address,
            lat: latNum,
            lon: lonNum,
            openStreetMapUrl: `https://www.google.com/maps/search/?api=1&query=${latNum},${lonNum}`,
            distanceKm: this.distanceKm(lat, lon, latNum, lonNum),
          };
        })
        .filter(Boolean)
        .sort((a, b) => (a?.distanceKm ?? 0) - (b?.distanceKm ?? 0))
        .slice(0, 20)
        : [];
      if (!response.ok || places.length === 0) {
        places = await this.findNearbyViaNominatim(lat, lon, radiusMeters / 1000);
      }
      if (places.length === 0) {
        return {
          success: true,
          center: { lat, lon },
          radiusKm: radiusMeters / 1000,
          places: this.fallbackNearbySearchLinks(lat, lon),
          fallback: true,
          message: 'No exact nearby results found. Showing quick search links.',
        };
      }
      const hasVet = places.some((p) => p?.kind === 'veterinary');
      const hasPetshop = places.some((p) => p?.kind === 'petshop');
      if (!hasVet || !hasPetshop) {
        const missingKind: Array<'veterinary' | 'petshop'> = [];
        if (!hasVet) missingKind.push('veterinary' as const);
        if (!hasPetshop) missingKind.push('petshop' as const);
        for (const kind of missingKind) {
          const extra = await this.findNearbyViaNominatimKind(lat, lon, radiusMeters / 1000, kind);
          places.push(...extra);
        }
        const deduped = new Map<string, (typeof places)[number]>();
        for (const place of places) {
          if (!place) continue;
          const key = `${place.kind}-${Math.round(place.lat * 10000)}-${Math.round(place.lon * 10000)}`;
          if (!deduped.has(key)) deduped.set(key, place);
        }
        places = Array.from(deduped.values());
        const hasVetAfter = places.some((p) => p?.kind === 'veterinary');
        const hasPetshopAfter = places.some((p) => p?.kind === 'petshop');
        const fallback = this.fallbackNearbySearchLinks(lat, lon);
        if (!hasVetAfter) {
          const vetFallback = fallback.find((f) => f.kind === 'veterinary');
          if (vetFallback) places.push(vetFallback);
        }
        if (!hasPetshopAfter) {
          const petFallback = fallback.find((f) => f.kind === 'petshop');
          if (petFallback) places.push(petFallback);
        }
      }
      return {
        success: true,
        center: { lat, lon },
        radiusKm: radiusMeters / 1000,
        places: places
          .sort((a, b) => (a?.distanceKm ?? 0) - (b?.distanceKm ?? 0))
          .slice(0, 20),
      };
    } catch {
      return {
        success: true,
        center: { lat, lon },
        radiusKm: radiusMeters / 1000,
        places: this.fallbackNearbySearchLinks(lat, lon),
        fallback: true,
        message: 'Nearby service unavailable. Showing quick search links.',
      };
    }
  }

  async adminSummary() {
    const [users, pets, reminders, payments, premiumUsers] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.pet.count(),
      this.prisma.reminder.count(),
      this.prisma.payment.count(),
      this.prisma.user.count({ where: { premium: true } }),
    ]);

    return { users, pets, reminders, payments, premiumUsers };
  }

  async adminUsers(adminId: string) {
    await this.ensureAdmin(adminId);
    return this.prisma.user.findMany({
      where: { role: Role.PET_OWNER },
      select: {
        id: true,
        fullName: true,
        email: true,
        premium: true,
        createdAt: true,
        _count: {
          select: {
            pets: true,
            payments: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async adminUpdatePremium(userId: string, adminId: string, premium: boolean) {
    await this.ensureAdmin(adminId);
    await this.prisma.user.update({
      where: { id: userId },
      data: { premium },
    });
    return { success: true };
  }

  async adminReports(adminId: string) {
    await this.ensureAdmin(adminId);
    const [users, pets, reminders, payments, premiumUsers] = await Promise.all([
      this.prisma.user.count({ where: { role: Role.PET_OWNER } }),
      this.prisma.pet.count(),
      this.prisma.reminder.count(),
      this.prisma.payment.count(),
      this.prisma.user.count({ where: { premium: true, role: Role.PET_OWNER } }),
    ]);
    return {
      generatedAt: new Date().toISOString(),
      metrics: { users, pets, reminders, payments, premiumUsers },
    };
  }

  private async ensureOwner(ownerId: string) {
    const owner = await this.prisma.user.findFirst({
      where: { id: ownerId, role: Role.PET_OWNER },
    });
    if (!owner) {
      throw new NotFoundException('Pet owner not found.');
    }
  }

  private async ensureAdmin(adminId: string) {
    const admin = await this.prisma.user.findFirst({
      where: { id: adminId, role: Role.ADMIN },
    });
    if (!admin) {
      throw new UnauthorizedException('Admin not authorized.');
    }
  }

  private async ensurePet(petId: string) {
    const pet = await this.prisma.pet.findUnique({ where: { id: petId } });
    if (!pet) {
      throw new NotFoundException('Pet not found.');
    }
    return pet;
  }

  private todayRange() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start, end };
  }

  private injectLinks(answer: string) {
    const lines = answer.split('\n');
    return lines
      .map((line) => {
        const sourceName = Object.keys(this.sourceMap).find((name) =>
          line.toLowerCase().includes(name.toLowerCase()),
        );
        if (!sourceName) return line;
        return `- ${sourceName}: ${this.sourceMap[sourceName]}`;
      })
      .join('\n');
  }

  private buildPetImageUrl(species: string, breed?: string, name?: string) {
    const s = (species ?? '').toLowerCase();
    const b = (breed ?? '').toLowerCase();
    const mapped: Record<string, string> = {
      'golden retriever':
        'https://images.unsplash.com/photo-1633722715463-d30f4f325e24?q=80&w=1200&auto=format&fit=crop',
      labrador:
        'https://images.unsplash.com/photo-1561037404-61cd46aa615b?q=80&w=1200&auto=format&fit=crop',
      poodle:
        'https://images.unsplash.com/photo-1616190264687-b0f6f4d8d764?q=80&w=1200&auto=format&fit=crop',
      'french bulldog':
        'https://images.unsplash.com/photo-1583512603805-3cc6b41f3edb?q=80&w=1200&auto=format&fit=crop',
      'british shorthair':
        'https://images.unsplash.com/photo-1574158622682-e40e69881006?q=80&w=1200&auto=format&fit=crop',
      persian:
        'https://images.unsplash.com/photo-1543852786-1cf6624b9987?q=80&w=1200&auto=format&fit=crop',
      siamese:
        'https://images.unsplash.com/photo-1596854407944-bf87f6fdd49e?q=80&w=1200&auto=format&fit=crop',
      'maine coon':
        'https://images.unsplash.com/photo-1513245543132-31f507417b26?q=80&w=1200&auto=format&fit=crop',
    };
    if (mapped[b]) return mapped[b];
    if (s.includes('dog')) {
      return 'https://images.unsplash.com/photo-1517849845537-4d257902454a?q=80&w=1200&auto=format&fit=crop';
    }
    if (s.includes('cat')) {
      return 'https://images.unsplash.com/photo-1519052537078-e6302a4968d4?q=80&w=1200&auto=format&fit=crop';
    }
    if (s.includes('bird')) {
      return 'https://images.unsplash.com/photo-1444464666168-49d633b86797?q=80&w=1200&auto=format&fit=crop';
    }
    if (s.includes('rabbit')) {
      return 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?q=80&w=1200&auto=format&fit=crop';
    }
    const query = encodeURIComponent(`${species ?? 'pet'} ${name ?? ''} animal`);
    return `https://source.unsplash.com/1200x900/?${query}`;
  }

  private buildImageFallbackUrl(prompt: string, style: string) {
    const seed = encodeURIComponent(`pet image ${style} ${prompt}`.slice(0, 120));
    return `https://picsum.photos/seed/${seed}/1024/1024`;
  }

  private safeParseTrackerNote(note: string | null) {
    if (!note) return null;
    try {
      const parsed = JSON.parse(note) as {
        mood?: string;
        appetite?: string;
        energy?: string;
        note?: string;
      };
      return parsed;
    } catch {
      return null;
    }
  }

  private safeParseAlbumNote(note: string | null) {
    if (!note) return null;
    try {
      const parsed = JSON.parse(note) as {
        imageDataUrl?: string;
        note?: string;
      };
      return parsed;
    } catch {
      return null;
    }
  }

  private distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const toRad = (v: number) => (v * Math.PI) / 180;
    const earth = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((earth * c).toFixed(2));
  }

  private fallbackNearbySearchLinks(lat: number, lon: number) {
    const veterinaryQuery = encodeURIComponent(`veterinary near ${lat},${lon}`);
    const petshopQuery = encodeURIComponent(`pet shop near ${lat},${lon}`);
    return [
      {
        id: 'fallback-vet',
        kind: 'veterinary',
        name: 'Search nearby veterinary clinics',
        address: 'Open map search around your location',
        lat,
        lon,
        openStreetMapUrl: `https://www.google.com/maps/search/?api=1&query=${veterinaryQuery}`,
        distanceKm: 0,
      },
      {
        id: 'fallback-petshop',
        kind: 'petshop',
        name: 'Search nearby pet shops',
        address: 'Open map search around your location',
        lat,
        lon,
        openStreetMapUrl: `https://www.google.com/maps/search/?api=1&query=${petshopQuery}`,
        distanceKm: 0,
      },
    ];
  }

  private async findNearbyViaNominatim(lat: number, lon: number, radiusKm: number) {
    const latDelta = radiusKm / 111;
    const lonDelta = radiusKm / (111 * Math.cos((lat * Math.PI) / 180));
    const left = lon - lonDelta;
    const right = lon + lonDelta;
    const top = lat + latDelta;
    const bottom = lat - latDelta;

    const toUrl = (query: string) =>
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        query,
      )}&limit=12&bounded=1&viewbox=${left},${top},${right},${bottom}`;

    const [vetRes, shopRes] = await Promise.all([
      fetch(toUrl('veterinary clinic'), {
        headers: { 'User-Agent': 'Pet Care Assistant/1.0' },
      }),
      fetch(toUrl('pet shop'), {
        headers: { 'User-Agent': 'Pet Care Assistant/1.0' },
      }),
    ]);

    const [vetData, shopData] = await Promise.all([
      vetRes.json().catch(() => []),
      shopRes.json().catch(() => []),
    ]);

    type NominatimRow = {
      place_id?: number;
      display_name?: string;
      lat?: string;
      lon?: string;
      name?: string;
    };
    const rows = [
      ...(Array.isArray(vetData) ? (vetData as NominatimRow[]).map((r) => ({ ...r, kind: 'veterinary' as const })) : []),
      ...(Array.isArray(shopData)
        ? (shopData as NominatimRow[]).map((r) => ({ ...r, kind: 'petshop' as const }))
        : []),
    ];

    return rows
      .map((row) => {
        const pLat = Number(row.lat);
        const pLon = Number(row.lon);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return null;
        const label = row.name?.trim() || row.display_name?.split(',')[0] || (row.kind === 'veterinary' ? 'Veterinary Clinic' : 'Pet Shop');
        return {
          id: `nominatim-${row.kind}-${row.place_id ?? `${pLat}-${pLon}`}`,
          kind: row.kind,
          name: label,
          address: row.display_name || 'Address unavailable',
          lat: pLat,
          lon: pLon,
          openStreetMapUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLon}`,
          distanceKm: this.distanceKm(lat, lon, pLat, pLon),
        };
      })
      .filter(Boolean)
      .sort((a, b) => (a?.distanceKm ?? 0) - (b?.distanceKm ?? 0))
      .slice(0, 20);
  }

  private async findNearbyViaNominatimKind(
    lat: number,
    lon: number,
    radiusKm: number,
    kind: 'veterinary' | 'petshop',
  ) {
    const latDelta = radiusKm / 111;
    const lonDelta = radiusKm / (111 * Math.cos((lat * Math.PI) / 180));
    const left = lon - lonDelta;
    const right = lon + lonDelta;
    const top = lat + latDelta;
    const bottom = lat - latDelta;
    const queries =
      kind === 'veterinary'
        ? ['veteriner', 'veterinary clinic', 'animal hospital']
        : ['pet shop', 'pet store', 'petshop'];
    const toUrl = (query: string) =>
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        query,
      )}&limit=8&bounded=1&viewbox=${left},${top},${right},${bottom}`;
    const responses = await Promise.all(
      queries.map((q) =>
        fetch(toUrl(q), {
          headers: { 'User-Agent': 'Pet Care Assistant/1.0' },
        }).then((r) => r.json().catch(() => [])),
      ),
    );
    type Row = {
      place_id?: number;
      display_name?: string;
      lat?: string;
      lon?: string;
      name?: string;
    };
    const allRows = responses.flatMap((r) => (Array.isArray(r) ? (r as Row[]) : []));
    return allRows
      .map((row) => {
        const pLat = Number(row.lat);
        const pLon = Number(row.lon);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return null;
        return {
          id: `nominatim-${kind}-${row.place_id ?? `${pLat}-${pLon}`}`,
          kind,
          name:
            row.name?.trim() ||
            row.display_name?.split(',')[0] ||
            (kind === 'veterinary' ? 'Veterinary Clinic' : 'Pet Shop'),
          address: row.display_name || 'Address unavailable',
          lat: pLat,
          lon: pLon,
          openStreetMapUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLon}`,
          distanceKm: this.distanceKm(lat, lon, pLat, pLon),
        };
      })
      .filter(Boolean)
      .sort((a, b) => (a?.distanceKm ?? 0) - (b?.distanceKm ?? 0))
      .slice(0, 12);
  }
}
