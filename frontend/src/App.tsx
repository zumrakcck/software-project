import {
  AlertTriangle,
  Bell,
  Camera,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageCircle,
  Navigation,
  Plus,
  Save,
  Send,
  Sparkles,
  Soup,
  Trash2,
  User,
  Users,
  WandSparkles,
  WavesLadder,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import './App.css';

const API_URL = 'http://localhost:3000/api';
type Role = 'PET_OWNER' | 'ADMIN';
type ActivityType = 'mama' | 'su' | 'gezinti' | 'temizlik';
type Section =
  | 'overview'
  | 'chat'
  | 'tracker'
  | 'album'
  | 'nearby'
  | 'profile'
  | 'admin';

type UserType = {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  premium: boolean;
};
type Pet = {
  id: string;
  name: string;
  species: string;
  breed: string;
  imageUrl?: string;
  weightKg?: number;
};
type Reminder = { id: string; title: string; remindAt: string; pet: Pet };
type DailyActivity = { type: ActivityType; checked: boolean };
type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageDataUrl?: string;
};
type TrackerEntry = {
  id: string;
  loggedAt: string;
  mood: string;
  appetite: string;
  energy: string;
  note: string;
};
type AlbumEntry = {
  id: string;
  loggedAt: string;
  imageDataUrl: string;
  note: string;
};
type NearbyPlace = {
  id: string;
  kind: 'veterinary' | 'petshop';
  name: string;
  address: string;
  lat: number;
  lon: number;
  openStreetMapUrl: string;
  distanceKm: number;
};
type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  premium: boolean;
  createdAt: string;
  _count: {
    pets: number;
    payments: number;
  };
};
type PlanType = 'MONTHLY' | 'YEARLY';
const SPECIES_OPTIONS = ['Dog', 'Cat', 'Bird', 'Rabbit', 'Other'] as const;
const BREED_OPTIONS: Record<string, string[]> = {
  Dog: ['Golden Retriever', 'Labrador', 'Poodle', 'French Bulldog', 'Other'],
  Cat: ['British Shorthair', 'Persian', 'Siamese', 'Maine Coon', 'Other'],
  Bird: ['Budgerigar', 'Cockatiel', 'Canary', 'Parrot', 'Other'],
  Rabbit: ['Holland Lop', 'Mini Rex', 'Lionhead', 'Netherland Dwarf', 'Other'],
  Other: ['Other'],
};
const BREED_IMAGE_MAP: Record<string, string> = {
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

function App() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [section, setSection] = useState<Section>('overview');
  const [user, setUser] = useState<UserType | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');

  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPetId, setSelectedPetId] = useState('');
  const [petName, setPetName] = useState('');
  const [petSpecies, setPetSpecies] = useState('');
  const [petBreed, setPetBreed] = useState('');
  const [petWeight, setPetWeight] = useState('');
  const [editingPetId, setEditingPetId] = useState('');

  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [dailyActivities, setDailyActivities] = useState<DailyActivity[]>([]);

  const [chatMessage, setChatMessage] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-assistant',
      role: 'assistant',
      text: 'Hi! I am your Pet Assistant. Ask me anything about health, feeding, or daily care.',
    },
  ]);
  const [isThinking, setIsThinking] = useState(false);

  const [chatImageDataUrl, setChatImageDataUrl] = useState('');
  const [trackerEntries, setTrackerEntries] = useState<TrackerEntry[]>([]);
  const [trackerMood, setTrackerMood] = useState('normal');
  const [trackerAppetite, setTrackerAppetite] = useState('normal');
  const [trackerEnergy, setTrackerEnergy] = useState('normal');
  const [trackerNote, setTrackerNote] = useState('');
  const [editingTrackerId, setEditingTrackerId] = useState('');
  const [albumEntries, setAlbumEntries] = useState<AlbumEntry[]>([]);
  const [albumImageDataUrl, setAlbumImageDataUrl] = useState('');
  const [albumNote, setAlbumNote] = useState('');
  const [albumFilterStart, setAlbumFilterStart] = useState('');
  const [albumFilterEnd, setAlbumFilterEnd] = useState('');
  const [lightboxImage, setLightboxImage] = useState<AlbumEntry | null>(null);
  const [activatingPremium, setActivatingPremium] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanType>('MONTHLY');
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [paymentSuccessText, setPaymentSuccessText] = useState('');
  const [profileName, setProfileName] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [nearbyRequestedOnce, setNearbyRequestedOnce] = useState(false);

  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminPlanFilter, setAdminPlanFilter] = useState<'all' | 'premium' | 'free'>('all');
  const [adminStats, setAdminStats] = useState<{
    users: number;
    pets: number;
    reminders: number;
    payments: number;
    premiumUsers: number;
  } | null>(null);

  async function callApi(path: string, method: string, body?: object) {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message ?? 'Request failed');
    return data as any;
  }

  const activityMeta = useMemo(
    () => ({
      mama: { label: 'Food', icon: Soup },
      su: { label: 'Water', icon: Droplets },
      gezinti: { label: 'Walk', icon: WavesLadder },
      temizlik: { label: 'Cleaning', icon: Sparkles },
    }),
    [],
  );
  const activityTypes = useMemo(
    () => Object.keys(activityMeta) as ActivityType[],
    [activityMeta],
  );

  function getDefaultPetImage(species: string, breed?: string) {
    const b = breed?.toLowerCase().trim();
    if (b && BREED_IMAGE_MAP[b]) return BREED_IMAGE_MAP[b];
    const s = species.toLowerCase();
    if (s.includes('cat')) {
      return 'https://images.unsplash.com/photo-1519052537078-e6302a4968d4?q=80&w=1200&auto=format&fit=crop';
    }
    if (s.includes('dog')) {
      return 'https://images.unsplash.com/photo-1517849845537-4d257902454a?q=80&w=1200&auto=format&fit=crop';
    }
    if (s.includes('bird')) {
      return 'https://images.unsplash.com/photo-1444464666168-49d633b86797?q=80&w=1200&auto=format&fit=crop';
    }
    if (s.includes('rabbit')) {
      return 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?q=80&w=1200&auto=format&fit=crop';
    }
    return 'https://images.unsplash.com/photo-1450778869180-41d0601e046e?q=80&w=1200&auto=format&fit=crop';
  }

  async function fetchOwnerData(ownerId: string) {
    const [petsData, remindersData] = await Promise.all([
      callApi(`/pets/${ownerId}`, 'GET'),
      callApi(`/reminders/${ownerId}`, 'GET'),
    ]);
    setPets(petsData);
    setReminders(remindersData);
    if (petsData.length > 0) setSelectedPetId((old) => old || petsData[0].id);
    else {
      setSelectedPetId('');
      setDailyActivities([]);
    }
  }

  async function fetchActivities(ownerId: string, petId: string) {
    const result = await callApi(`/activities/${ownerId}/${petId}`, 'GET');
    setDailyActivities(result.activities);
  }

  async function fetchTracker(ownerId: string, petId: string) {
    const result = await callApi(`/activities/tracker/${ownerId}/${petId}`, 'GET');
    setTrackerEntries(result.entries ?? []);
  }

  async function fetchAlbum(ownerId: string, petId: string) {
    const result = await callApi(`/activities/album/${ownerId}/${petId}`, 'GET');
    setAlbumEntries(result.entries ?? []);
  }

  async function fetchAdminData(adminId: string) {
    const [usersData, reportData] = await Promise.all([
      callApi(`/admin/users/${adminId}`, 'GET'),
      callApi(`/admin/reports/${adminId}`, 'GET'),
    ]);
    setAdminUsers(usersData);
    setAdminStats(reportData.metrics);
  }

  useEffect(() => {
    if (!user) return;
    setProfileName(user.fullName);
    if (user.role === 'ADMIN') {
      setSection('admin');
      fetchAdminData(user.id).catch(() => setError('Failed to load admin data.'));
      return;
    }
    fetchOwnerData(user.id).catch(() => setError('Failed to load dashboard data.'));
  }, [user?.id]);

  useEffect(() => {
    if (!user || !selectedPetId || user.role !== 'PET_OWNER') return;
    fetchActivities(user.id, selectedPetId).catch(() =>
      setError('Failed to load daily activities.'),
    );
    fetchTracker(user.id, selectedPetId).catch(() =>
      setError('Failed to load tracker entries.'),
    );
    fetchAlbum(user.id, selectedPetId).catch(() =>
      setError('Failed to load album entries.'),
    );
  }, [user?.id, selectedPetId]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await callApi('/auth/register', 'POST', {
        fullName: registerName,
        email: registerEmail,
        password: registerPassword,
      });
      if (!result.success) {
        setError(result.message ?? 'Registration failed');
        return;
      }
      setMode('login');
      setLoginEmail(registerEmail);
      setLoginPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await callApi('/auth/login', 'POST', {
        email: loginEmail,
        password: loginPassword,
      });
      setUser(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function upsertPet(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError('');
    try {
      if (editingPetId) {
        await callApi(`/pets/${editingPetId}`, 'PATCH', {
          ownerId: user.id,
          name: petName,
          species: petSpecies,
          breed: petBreed,
          weightKg: petWeight ? Number(petWeight) : undefined,
        });
      } else {
        await callApi('/pets', 'POST', {
          ownerId: user.id,
          name: petName,
          species: petSpecies,
          breed: petBreed,
          weightKg: petWeight ? Number(petWeight) : undefined,
        });
      }
      setPetName('');
      setPetSpecies('');
      setPetBreed('');
      setPetWeight('');
      setEditingPetId('');
      await fetchOwnerData(user.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pet could not be saved');
    }
  }

  async function deletePet(petId: string) {
    if (!user) return;
    await callApi(`/pets/${petId}`, 'DELETE', { ownerId: user.id });
    await fetchOwnerData(user.id);
  }

  function editPet(pet: Pet) {
    setEditingPetId(pet.id);
    setPetName(pet.name);
    const normalizedSpecies = SPECIES_OPTIONS.find(
      (species) => species.toLowerCase() === pet.species.toLowerCase(),
    );
    const finalSpecies = normalizedSpecies ?? 'Other';
    setPetSpecies(finalSpecies);
    const breedPool = BREED_OPTIONS[finalSpecies] ?? ['Other'];
    const normalizedBreed = breedPool.find(
      (breed) => breed.toLowerCase() === pet.breed.toLowerCase(),
    );
    setPetBreed(normalizedBreed ?? 'Other');
    setPetWeight(pet.weightKg ? String(pet.weightKg) : '');
  }

  async function addReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !selectedPetId) return;
    try {
      await callApi('/reminders', 'POST', {
        petId: selectedPetId,
        title: reminderTitle,
        remindAt: reminderDate,
      });
      setReminderTitle('');
      setReminderDate('');
      await fetchOwnerData(user.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reminder could not be added');
    }
  }

  async function deleteReminder(reminderId: string) {
    if (!user) return;
    try {
      await callApi(`/reminders/${reminderId}`, 'DELETE', { ownerId: user.id });
      await fetchOwnerData(user.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reminder could not be deleted');
    }
  }

  async function toggleActivity(type: ActivityType) {
    if (!user || !selectedPetId) return;
    await callApi('/activities/toggle', 'POST', {
      ownerId: user.id,
      petId: selectedPetId,
      activityType: type,
    });
    await fetchActivities(user.id, selectedPetId);
  }

  async function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !chatMessage.trim()) return;
    if (!user.premium) {
      setError('AI chat is available for Premium users only. Upgrade your plan in Profile.');
      return;
    }
    setError('');
    const userText = chatMessage.trim();
    const userBubble: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: userText,
      imageDataUrl: chatImageDataUrl || undefined,
    };
    setChatMessages((prev) => [...prev, userBubble]);
    setChatMessage('');
    setIsThinking(true);
    try {
      const result = await callApi('/ai/chat', 'POST', {
        ownerId: user.id,
        message: userText,
        imageDataUrl: chatImageDataUrl || undefined,
      });
      if (!result.success) {
        setError(result.message ?? 'Chat request failed');
        return;
      }
      const suggestion = result.veterinarianSuggestion
        ? `\nVeterinarian suggestion: ${result.veterinarianSuggestion}`
        : '';
      const assistantBubble: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: `${result.response}${suggestion}`,
      };
      setChatMessages((prev) => [...prev, assistantBubble]);
      setChatImageDataUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat request failed');
    } finally {
      setIsThinking(false);
    }
  }

  async function addTrackerEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !selectedPetId) return;
    setError('');
    try {
      const result = editingTrackerId
        ? await callApi(`/activities/tracker/${editingTrackerId}`, 'PATCH', {
            ownerId: user.id,
            mood: trackerMood,
            appetite: trackerAppetite,
            energy: trackerEnergy,
            note: trackerNote,
          })
        : await callApi('/activities/tracker', 'POST', {
            ownerId: user.id,
            petId: selectedPetId,
            mood: trackerMood,
            appetite: trackerAppetite,
            energy: trackerEnergy,
            note: trackerNote,
          });
      if (!result.success) {
        setError(result.message ?? 'Tracker entry could not be saved');
        return;
      }
      setEditingTrackerId('');
      setTrackerMood('normal');
      setTrackerAppetite('normal');
      setTrackerEnergy('normal');
      setTrackerNote('');
      await fetchTracker(user.id, selectedPetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tracker entry could not be saved');
    }
  }

  async function deleteTrackerEntry(entryId: string) {
    if (!user || !selectedPetId) return;
    setError('');
    try {
      const result = await callApi(`/activities/tracker/${entryId}`, 'DELETE', {
        ownerId: user.id,
      });
      if (!result.success) {
        setError(result.message ?? 'Tracker entry could not be deleted');
        return;
      }
      if (editingTrackerId === entryId) {
        setEditingTrackerId('');
        setTrackerMood('normal');
        setTrackerAppetite('normal');
        setTrackerEnergy('normal');
        setTrackerNote('');
      }
      await fetchTracker(user.id, selectedPetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tracker entry could not be deleted');
    }
  }

  function startEditTracker(entry: TrackerEntry) {
    setEditingTrackerId(entry.id);
    setTrackerMood(entry.mood);
    setTrackerAppetite(entry.appetite);
    setTrackerEnergy(entry.energy);
    setTrackerNote(entry.note ?? '');
  }

  async function addAlbumEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !selectedPetId) return;
    if (!albumImageDataUrl) {
      setError('Please upload an image first.');
      return;
    }
    setError('');
    try {
      const result = await callApi('/activities/album', 'POST', {
        ownerId: user.id,
        petId: selectedPetId,
        imageDataUrl: albumImageDataUrl,
        note: albumNote,
      });
      if (!result.success) {
        setError(result.message ?? 'Album entry could not be saved');
        return;
      }
      setAlbumImageDataUrl('');
      setAlbumNote('');
      await fetchAlbum(user.id, selectedPetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Album entry could not be saved');
    }
  }

  async function deleteAlbumEntry(entryId: string) {
    if (!user || !selectedPetId) return;
    setError('');
    try {
      const result = await callApi(`/activities/album/${entryId}`, 'DELETE', {
        ownerId: user.id,
      });
      if (!result.success) {
        setError(result.message ?? 'Album entry could not be deleted');
        return;
      }
      await fetchAlbum(user.id, selectedPetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Album entry could not be deleted');
    }
  }

  async function adminTogglePremium(targetUserId: string, premium: boolean) {
    if (!user || user.role !== 'ADMIN') return;
    await callApi(`/admin/users/${targetUserId}/premium`, 'PATCH', {
      adminId: user.id,
      premium,
    });
    await fetchAdminData(user.id);
  }

  async function activatePremiumPlan() {
    if (!user || user.role !== 'PET_OWNER' || user.premium) return;
    if (
      !cardName.trim() ||
      cardNumber.replace(/\s/g, '').length < 16 ||
      cardExpiry.length < 5 ||
      cardCvc.length < 3
    ) {
      setError('Please complete card details correctly.');
      return;
    }
    setError('');
    setActivatingPremium(true);
    try {
      const amount = selectedPlan === 'YEARLY' ? 499 : 59;
      const result = await callApi('/billing/activate-premium', 'POST', {
        ownerId: user.id,
        amount,
      });
      if (!result.success) {
        setError(result.message ?? 'Premium activation failed');
        return;
      }
      setUser({ ...user, premium: true });
      setPaymentSuccessText(
        selectedPlan === 'YEARLY'
          ? 'Payment successful. Yearly Premium is now active.'
          : 'Payment successful. Monthly Premium is now active.',
      );
      setShowPaymentForm(false);
      setCardName('');
      setCardNumber('');
      setCardExpiry('');
      setCardCvc('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Premium activation failed');
    } finally {
      setActivatingPremium(false);
    }
  }

  async function cancelPremiumPlan() {
    if (!user || user.role !== 'PET_OWNER' || !user.premium) return;
    setError('');
    setActivatingPremium(true);
    try {
      const result = await callApi('/billing/cancel-premium', 'POST', {
        ownerId: user.id,
      });
      if (!result.success) {
        setError(result.message ?? 'Premium cancellation failed');
        return;
      }
      setUser({ ...user, premium: false });
      setPaymentSuccessText('Premium has been cancelled. Your plan is now Free.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Premium cancellation failed');
    } finally {
      setActivatingPremium(false);
    }
  }

  async function saveProfileName(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError('');
    setSavingProfile(true);
    try {
      const result = await callApi('/users/profile', 'PATCH', {
        ownerId: user.id,
        fullName: profileName,
      });
      if (!result.success) {
        setError(result.message ?? 'Profile could not be updated');
        return;
      }
      setUser(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile could not be updated');
    } finally {
      setSavingProfile(false);
    }
  }

  async function findNearbyEmergencyPlaces() {
    if (!user) return;
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setError('');
    setLoadingNearby(true);
    setNearbyRequestedOnce(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await callApi('/locations/nearby', 'POST', {
            ownerId: user.id,
            lat: position.coords.latitude,
            lon: position.coords.longitude,
            radiusKm: 5,
          });
          if (!result.success) {
            setError(result.message ?? 'Could not fetch nearby places.');
            return;
          }
          setNearbyPlaces(result.places ?? []);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not fetch nearby places.');
        } finally {
          setLoadingNearby(false);
        }
      },
      () => {
        setLoadingNearby(false);
        setError('Location access denied.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  useEffect(() => {
    if (!user || user.role !== 'PET_OWNER') return;
    if (section !== 'overview') return;
    if (nearbyRequestedOnce || loadingNearby || nearbyPlaces.length > 0) return;
    findNearbyEmergencyPlaces();
  }, [user?.id, user?.role, section, nearbyRequestedOnce, loadingNearby, nearbyPlaces.length]);

  function openPaymentForm() {
    setPaymentSuccessText('');
    setError('');
    setShowPaymentForm(true);
  }

  function logout() {
    setUser(null);
    setSection('overview');
    setError('');
  }

  const selectedPet = pets.find((p) => p.id === selectedPetId) ?? pets[0];
  const selectedPetReminders = selectedPet
    ? reminders.filter((reminder) => reminder.pet.id === selectedPet.id)
    : [];
  const filteredAlbumEntries = albumEntries.filter((entry) => {
    const time = new Date(entry.loggedAt).getTime();
    const start = albumFilterStart
      ? new Date(`${albumFilterStart}T00:00:00`).getTime()
      : null;
    const end = albumFilterEnd ? new Date(`${albumFilterEnd}T23:59:59`).getTime() : null;
    if (start && time < start) return false;
    if (end && time > end) return false;
    return true;
  });
  const nearbyVeterinaries = nearbyPlaces.filter((p) => p.kind === 'veterinary');
  const nearbyPetshops = nearbyPlaces.filter((p) => p.kind === 'petshop');
  const activityCheckedMap = useMemo(
    () =>
      dailyActivities.reduce<Record<ActivityType, boolean>>(
        (acc, item) => {
          acc[item.type] = item.checked;
          return acc;
        },
        { mama: false, su: false, gezinti: false, temizlik: false },
      ),
    [dailyActivities],
  );
  const filteredAdminUsers = adminUsers.filter((entry) => {
    const q = adminSearch.trim().toLowerCase();
    const matchedQuery =
      !q ||
      entry.fullName.toLowerCase().includes(q) ||
      entry.email.toLowerCase().includes(q);
    const matchedPlan =
      adminPlanFilter === 'all' ||
      (adminPlanFilter === 'premium' && entry.premium) ||
      (adminPlanFilter === 'free' && !entry.premium);
    return matchedQuery && matchedPlan;
  });

  if (!user) {
  return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand">
            <WandSparkles size={28} />
            <h1>Pet Care Assistant</h1>
        </div>
          <p className="subtitle">Welcome to your modern pet care platform.</p>

          <div className="auth-switch">
        <button
              className={mode === 'login' ? 'active' : ''}
              onClick={() => setMode('login')}
          type="button"
        >
              Login
        </button>
            <button
              className={mode === 'register' ? 'active' : ''}
              onClick={() => setMode('register')}
              type="button"
            >
              Register
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="form-stack">
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Email"
                required
              />
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Password"
                required
              />
              <button type="submit" className="btn-primary" disabled={loading}>
                <LogIn size={16} /> {loading ? 'Logging in...' : 'Login'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="form-stack">
              <input
                value={registerName}
                onChange={(e) => setRegisterName(e.target.value)}
                placeholder="Full name"
                required
              />
              <input
                type="email"
                value={registerEmail}
                onChange={(e) => setRegisterEmail(e.target.value)}
                placeholder="Email"
                required
              />
              <input
                type="password"
                value={registerPassword}
                onChange={(e) => setRegisterPassword(e.target.value)}
                placeholder="Password"
                required
              />
              <button type="submit" className="btn-primary" disabled={loading}>
                <Plus size={16} /> {loading ? 'Registering...' : 'Register'}
              </button>
            </form>
          )}
          <p className="helper">Admin: admin@petcare.local / admin123</p>
          {error && <p className="error-box">{error}</p>}
      </section>
      </main>
    );
  }

  if (user.role === 'ADMIN') {
    return (
      <main className="app-shell">
        <aside className="sidebar">
          <h2>Admin</h2>
          <button className="active">
            <Users size={16} /> Users
          </button>
          <button onClick={logout}>
            <LogOut size={16} /> Logout
          </button>
        </aside>
        <section className="content">
          <header className="topbar">
            <div>
              <h1>Admin Panel</h1>
              <p>{user.email}</p>
            </div>
            <button className="btn-primary" onClick={() => fetchAdminData(user.id)}>
              Refresh Data
            </button>
          </header>
          {adminStats && (
            <div className="stats-grid">
              <article className="stat-card"><span>Users</span><strong>{adminStats.users}</strong></article>
              <article className="stat-card"><span>Pet</span><strong>{adminStats.pets}</strong></article>
              <article className="stat-card"><span>Premium</span><strong>{adminStats.premiumUsers}</strong></article>
              <article className="stat-card"><span>Payments</span><strong>{adminStats.payments}</strong></article>
            </div>
          )}
          <article className="panel">
            <h3>User and Premium Management</h3>
            <div className="admin-filters">
              <input
                placeholder="Search user by name or email"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
              />
              <select
                value={adminPlanFilter}
                onChange={(e) =>
                  setAdminPlanFilter(e.target.value as 'all' | 'premium' | 'free')
                }
              >
                <option value="all">All Plans</option>
                <option value="premium">Premium Users</option>
                <option value="free">Free Users</option>
              </select>
            </div>
            <ul className="list">
              {filteredAdminUsers.map((u) => (
                <li key={u.id}>
                  <div>
                    <strong>{u.fullName}</strong>
                    <small>{u.email}</small>
                    <small>
                      Pets: {u._count?.pets ?? 0} • Payments: {u._count?.payments ?? 0} •
                      Joined: {new Date(u.createdAt).toLocaleDateString()}
                    </small>
                  </div>
                  <div className="inline-actions">
                    <span className={`plan-chip ${u.premium ? 'premium' : 'free'}`}>
                      {u.premium ? 'Premium' : 'Free'}
                    </span>
                    <button
                      className={u.premium ? 'btn-danger' : 'btn-primary'}
                      onClick={() => adminTogglePremium(u.id, !u.premium)}
                    >
                      {u.premium ? 'Remove Premium' : 'Grant Premium'}
                    </button>
                  </div>
            </li>
              ))}
              {filteredAdminUsers.length === 0 && (
                <li>
                  <div>
                    <strong>No users found</strong>
                    <small>Try another search or filter.</small>
                  </div>
            </li>
              )}
          </ul>
          </article>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <h2>Pet Care Assistant</h2>
        <button className={section === 'overview' ? 'active' : ''} onClick={() => setSection('overview')}>
          <LayoutDashboard size={16} /> Dashboard
        </button>
        <button className={section === 'chat' ? 'active' : ''} onClick={() => setSection('chat')}>
          <MessageCircle size={16} /> Chatbot
        </button>
        <button
          className={section === 'tracker' ? 'active' : ''}
          onClick={() => setSection('tracker')}
        >
          <ClipboardList size={16} /> Pet Tracker
        </button>
        <button
          className={section === 'album' ? 'active' : ''}
          onClick={() => setSection('album')}
        >
          <ClipboardList size={16} /> Photo Album
        </button>
        <button
          className={section === 'nearby' ? 'active' : ''}
          onClick={() => setSection('nearby')}
        >
          <Navigation size={16} /> Nearby Help
        </button>
        <button className={section === 'profile' ? 'active' : ''} onClick={() => setSection('profile')}>
          <User size={16} /> Profile
        </button>
        <button onClick={logout}>
          <LogOut size={16} /> Logout
        </button>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <h1>Welcome back, {user.fullName}</h1>
            <p>{user.email} {user.premium ? '• Premium' : '• Free'}</p>
        </div>
          <span className="badge">{selectedPet ? selectedPet.name : 'Select a pet'}</span>
        </header>

        {error && <p className="error-box">{error}</p>}

        {section === 'overview' && (
          <>
            <div className="stats-grid">
              <article className="stat-card"><span>Total Pets</span><strong>{pets.length}</strong></article>
              <article className="stat-card"><span>Reminders</span><strong>{selectedPetReminders.length}</strong></article>
              <article className="stat-card"><span>Daily Checks</span><strong>{dailyActivities.filter((a) => a.checked).length}/4</strong></article>
              <article className="stat-card"><span>Plan</span><strong>{user.premium ? 'Premium' : 'Free'}</strong></article>
            </div>

            <div className="grid two">
              <article className="panel">
                <h3>My Pets</h3>
                <ul className="pet-list">
                  {pets.map((pet) => (
                    <li key={pet.id} className={pet.id === selectedPetId ? 'selected' : ''}>
                      <button onClick={() => setSelectedPetId(pet.id)}>
                        <img
                          src={pet.imageUrl || getDefaultPetImage(pet.species, pet.breed)}
                          alt={pet.name}
                          onError={(e) => {
                            e.currentTarget.src = getDefaultPetImage(
                              pet.species,
                              pet.breed,
                            );
                          }}
                        />
                        <div>
                          <strong>{pet.name}</strong>
                          <small>{pet.species} / {pet.breed}</small>
                        </div>
                      </button>
                      <div className="inline-actions">
                        <button onClick={() => editPet(pet)}>Edit</button>
                        <button className="btn-danger" onClick={() => deletePet(pet.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </article>

              <article className="panel">
                <h3>{editingPetId ? 'Update Pet' : 'Add New Pet'}</h3>
                <form className="form-stack" onSubmit={upsertPet}>
                  <input value={petName} onChange={(e) => setPetName(e.target.value)} placeholder="Pet name" required />
                  <select
                    value={petSpecies}
                    onChange={(e) => {
                      const nextSpecies = e.target.value;
                      setPetSpecies(nextSpecies);
                      setPetBreed(BREED_OPTIONS[nextSpecies]?.[0] ?? 'Other');
                    }}
                    required
                  >
                    <option value="" disabled>
                      Select species
                    </option>
                    {SPECIES_OPTIONS.map((species) => (
                      <option key={species} value={species}>
                        {species}
                      </option>
                    ))}
                  </select>
                  <select
                    value={petBreed}
                    onChange={(e) => setPetBreed(e.target.value)}
                    required
                    disabled={!petSpecies}
                  >
                    <option value="" disabled>
                      Select breed
                    </option>
                    {(BREED_OPTIONS[petSpecies] ?? ['Other']).map((breed) => (
                      <option key={breed} value={breed}>
                        {breed}
                      </option>
                    ))}
                  </select>
                  <input value={petWeight} onChange={(e) => setPetWeight(e.target.value)} placeholder="Weight" />
                  <button className="btn-primary" type="submit"><Save size={16} /> Save</button>
                </form>
              </article>
            </div>

            <div className="grid two">
              <article className="panel">
                <h3>Daily Activities</h3>
                <div className="activity-row">
                  {activityTypes.map((type) => {
                    const Icon = activityMeta[type].icon;
                    return (
                      <button
                        key={type}
                        className={`activity-btn ${activityCheckedMap[type] ? 'checked' : ''}`}
                        onClick={() => toggleActivity(type)}
                        disabled={!selectedPetId}
                      >
                        <Icon size={18} /> {activityMeta[type].label}
                      </button>
                    );
                  })}
                </div>
              </article>

              <article className="panel">
                <h3>Reminders</h3>
                <p className="muted-line">
                  {selectedPet
                    ? `Showing reminders for ${selectedPet.name}.`
                    : 'Select a pet to manage reminders.'}
                </p>
                <form className="form-inline" onSubmit={addReminder}>
                  <input value={reminderTitle} onChange={(e) => setReminderTitle(e.target.value)} placeholder="Title" required />
                  <input type="datetime-local" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} required />
                  <button className="btn-primary" type="submit" disabled={!selectedPetId}>
                    <Bell size={16} /> Add
                  </button>
                </form>
                <ul className="list">
                  {selectedPetReminders.map((r) => (
                    <li key={r.id}>
                      <div>
                        <strong>{r.title}</strong>
                        <small>{new Date(r.remindAt).toLocaleString()}</small>
                      </div>
                      <button className="btn-danger" onClick={() => deleteReminder(r.id)}><Trash2 size={14} /></button>
            </li>
                  ))}
                  {selectedPet && selectedPetReminders.length === 0 && (
                    <li>
                      <div>
                        <strong>No reminders yet</strong>
                        <small>Add a reminder for this pet.</small>
                      </div>
                    </li>
                  )}
                </ul>
              </article>
            </div>

          </>
        )}

        {section === 'nearby' && (
          <article className="panel">
            <h3>Emergency Nearby</h3>
            <p className="muted-line">
              Find the nearest veterinary clinics and pet shops around your current location.
            </p>
            <button
              className="btn-primary"
              type="button"
              onClick={findNearbyEmergencyPlaces}
              disabled={loadingNearby}
            >
              <Navigation size={16} />{' '}
              {loadingNearby ? 'Detecting location and searching...' : 'Refresh Nearby Vet & Pet Shop'}
            </button>
            <div className="nearby-sections">
              <section className="nearby-card veterinary">
                <h4>Veterinary Clinics</h4>
                <ul className="list nearby-list">
                  {nearbyVeterinaries.map((place) => (
                    <li key={place.id}>
                      <div>
                        <strong>{place.name}</strong>
                        <small>{place.address}</small>
                        <small>{place.distanceKm} km away</small>
                      </div>
                      <a href={place.openStreetMapUrl} target="_blank" rel="noreferrer">
                        Open Map
              </a>
            </li>
                  ))}
                  {nearbyVeterinaries.length === 0 && (
                    <li>
                      <div>
                        <strong>No veterinary clinics found yet</strong>
                        <small>Try refreshing your location search.</small>
                      </div>
                    </li>
                  )}
                </ul>
              </section>

              <section className="nearby-card petshop">
                <h4>Pet Shops</h4>
                <ul className="list nearby-list">
                  {nearbyPetshops.map((place) => (
                    <li key={place.id}>
                      <div>
                        <strong>{place.name}</strong>
                        <small>{place.address}</small>
                        <small>{place.distanceKm} km away</small>
                      </div>
                      <a href={place.openStreetMapUrl} target="_blank" rel="noreferrer">
                        Open Map
              </a>
            </li>
                  ))}
                  {nearbyPetshops.length === 0 && (
                    <li>
                      <div>
                        <strong>No pet shops found yet</strong>
                        <small>Try refreshing your location search.</small>
                      </div>
                    </li>
                  )}
                </ul>
              </section>
            </div>
            <p className="muted-line emergency-note">
              <AlertTriangle size={14} /> In severe emergencies, call local veterinary services
              immediately.
            </p>
          </article>
        )}

        {section === 'chat' && (
          <article className="panel">
            <h3>Pet Assistant Chatbot</h3>
            {!user.premium && (
              <p className="warn">
                AI chat is a Premium feature. Upgrade your plan from the Profile section to continue.
              </p>
            )}
            <div className="chat-thread">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`chat-bubble ${msg.role === 'user' ? 'user' : 'assistant'}`}
                >
                  <span className="chat-role">
                    {msg.role === 'user' ? 'You' : 'Pet Assistant'}
                  </span>
                  {msg.imageDataUrl && (
                    <img
                      className="chat-bubble-image"
                      src={msg.imageDataUrl}
                      alt="message attachment"
                    />
                  )}
                  <p>{msg.text}</p>
                </div>
              ))}
              {isThinking && (
                <div className="chat-bubble assistant thinking">
                  <span className="chat-role">Pet Assistant</span>
                  <p>Thinking...</p>
                </div>
              )}
            </div>
            <form className="chat-composer" onSubmit={sendChat}>
              <input
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                placeholder="Ask anything about your pet..."
                required
                disabled={!user.premium || isThinking}
              />
              <label className="file-pill" htmlFor="chat-image-input">
                <Camera size={14} />
                {chatImageDataUrl ? 'Image attached' : 'Attach image'}
              </label>
              <input
                id="chat-image-input"
                type="file"
                accept="image/*"
                className="hidden-file"
                disabled={!user.premium || isThinking}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) {
                    setChatImageDataUrl('');
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setChatImageDataUrl(reader.result);
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
              <button className="btn-primary" type="submit" disabled={!user.premium || isThinking}>
                <Send size={16} /> Send
              </button>
            </form>
            {!user.premium && (
              <button className="btn-primary" type="button" onClick={openPaymentForm}>
                Upgrade to Premium
              </button>
            )}
            {chatImageDataUrl && (
              <div className="chat-image-preview">
                <img src={chatImageDataUrl} alt="chat attachment" />
                <button
                  type="button"
                  onClick={() => setChatImageDataUrl('')}
                  className="btn-danger"
                >
                  Remove
                </button>
              </div>
            )}
          </article>
        )}

        {section === 'tracker' && (
          <article className="panel">
            <h3>
              Pet Tracker
              {selectedPet ? ` • ${selectedPet.name}` : ''}
            </h3>
            <p className="muted-line">
              Track mood, appetite, and energy for the selected pet.
            </p>
            <form className="form-stack" onSubmit={addTrackerEntry}>
              <select value={trackerMood} onChange={(e) => setTrackerMood(e.target.value)}>
                <option value="happy">Mood: Happy</option>
                <option value="normal">Mood: Normal</option>
                <option value="anxious">Mood: Anxious</option>
                <option value="sad">Mood: Sad</option>
              </select>
              <select
                value={trackerAppetite}
                onChange={(e) => setTrackerAppetite(e.target.value)}
              >
                <option value="good">Appetite: Good</option>
                <option value="normal">Appetite: Normal</option>
                <option value="low">Appetite: Low</option>
              </select>
              <select value={trackerEnergy} onChange={(e) => setTrackerEnergy(e.target.value)}>
                <option value="high">Energy: High</option>
                <option value="normal">Energy: Normal</option>
                <option value="low">Energy: Low</option>
              </select>
              <input
                value={trackerNote}
                onChange={(e) => setTrackerNote(e.target.value)}
                placeholder="Optional note..."
              />
              <button className="btn-primary" type="submit" disabled={!selectedPetId}>
                <Save size={16} /> {editingTrackerId ? 'Update Tracker Entry' : 'Save Tracker Entry'}
              </button>
              {editingTrackerId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTrackerId('');
                    setTrackerMood('normal');
                    setTrackerAppetite('normal');
                    setTrackerEnergy('normal');
                    setTrackerNote('');
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </form>
            <ul className="list">
              {trackerEntries.map((entry) => (
                <li key={entry.id}>
                  <div>
                    <strong>
                      {entry.mood} / {entry.appetite} / {entry.energy}
                    </strong>
                    <small>{new Date(entry.loggedAt).toLocaleString()}</small>
                    {entry.note && <small>{entry.note}</small>}
                  </div>
                  <div className="inline-actions">
                    <button type="button" onClick={() => startEditTracker(entry)}>
                      Edit
                    </button>
                    <button
                      className="btn-danger"
                      type="button"
                      onClick={() => deleteTrackerEntry(entry.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
            </li>
              ))}
          </ul>
          </article>
        )}

        {section === 'album' && (
          <article className="panel">
            <h3>
              Photo Album
              {selectedPet ? ` • ${selectedPet.name}` : ''}
            </h3>
            <p className="muted-line">
              Each pet has its own separate album. Select a pet to view and upload photos.
            </p>
            <h3>Pet Photos</h3>
            <p className="muted-line">
              Upload your pet photos and keep a personal memory album.
            </p>
            <form className="form-stack" onSubmit={addAlbumEntry}>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) {
                    setAlbumImageDataUrl('');
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setAlbumImageDataUrl(reader.result);
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
              <input
                value={albumNote}
                onChange={(e) => setAlbumNote(e.target.value)}
                placeholder="Photo note (optional)..."
              />
              <button className="btn-primary" type="submit" disabled={!selectedPetId}>
                <Save size={16} /> Add to Album
              </button>
            </form>
            {albumImageDataUrl && (
              <div className="album-upload-preview">
                <img src={albumImageDataUrl} alt="album preview" />
        </div>
            )}
            <div className="album-grid">
              <div className="album-filters">
                <input
                  type="date"
                  value={albumFilterStart}
                  onChange={(e) => setAlbumFilterStart(e.target.value)}
                />
                <input
                  type="date"
                  value={albumFilterEnd}
                  onChange={(e) => setAlbumFilterEnd(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => {
                    setAlbumFilterStart('');
                    setAlbumFilterEnd('');
                  }}
                >
                  Clear Filter
                </button>
              </div>
              {filteredAlbumEntries.map((entry) => (
                <article key={entry.id} className="album-card">
                  <div className="album-image-wrap">
                    <img
                      src={entry.imageDataUrl}
                      alt="pet album"
                      onClick={() => setLightboxImage(entry)}
                    />
                  </div>
                  <div className="album-meta">
                    <small>{new Date(entry.loggedAt).toLocaleString()}</small>
                    {entry.note && <p>{entry.note}</p>}
                    <button
                      className="btn-danger"
                      type="button"
                      onClick={() => deleteAlbumEntry(entry.id)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </article>
        )}

        {section === 'profile' && (
          <article className="panel profile profile-pro">
            <div className="profile-hero">
              <div className="profile-avatar">
                <User size={30} />
              </div>
              <div>
                <h3>{user.fullName}</h3>
                <p>{user.email}</p>
                <span className={`plan-chip ${user.premium ? 'premium' : 'free'}`}>
                  {user.premium ? 'Premium Plan' : 'Free Plan'}
                </span>
              </div>
            </div>

            <div className="profile-stats">
              <div className="mini-stat">
                <small>Pets</small>
                <strong>{pets.length}</strong>
              </div>
              <div className="mini-stat">
                <small>Reminders</small>
                <strong>{reminders.length}</strong>
              </div>
              <div className="mini-stat">
                <small>Album Photos</small>
                <strong>{albumEntries.length}</strong>
              </div>
            </div>

            <div className="profile-section">
              <h4>Edit Profile</h4>
              <form className="form-stack profile-edit-form" onSubmit={saveProfileName}>
                <input
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Full name"
                  required
                />
                <button className="btn-primary" type="submit" disabled={savingProfile}>
                  <Save size={16} /> {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </form>
            </div>

            <div className="profile-section">
              <h4>Subscription</h4>
              <p className="muted-line">
                {user.premium
                  ? 'You can use all premium capabilities.'
                  : 'Upgrade to unlock premium capabilities.'}
              </p>
              {paymentSuccessText && <p className="success-box">{paymentSuccessText}</p>}
              {!user.premium ? (
                <button
                  className="btn-primary"
                  onClick={openPaymentForm}
                  disabled={activatingPremium}
                  type="button"
                >
                  Upgrade to Premium
                </button>
              ) : (
                <button
                  className="btn-danger"
                  onClick={cancelPremiumPlan}
                  disabled={activatingPremium}
                  type="button"
                >
                  {activatingPremium ? 'Cancelling...' : 'Cancel Premium'}
                </button>
              )}
            </div>
          </article>
        )}
      </section>
      {lightboxImage && (
        <section className="lightbox-backdrop" onClick={() => setLightboxImage(null)}>
          <article className="lightbox-modal" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImage.imageDataUrl} alt="pet full" />
            <div className="lightbox-meta">
              <small>{new Date(lightboxImage.loggedAt).toLocaleString()}</small>
              {lightboxImage.note && <p>{lightboxImage.note}</p>}
            </div>
            <button type="button" onClick={() => setLightboxImage(null)}>
              Close
            </button>
          </article>
        </section>
      )}
      {!user.premium && showPaymentForm && (
        <section className="payment-backdrop" onClick={() => setShowPaymentForm(false)}>
          <article className="payment-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Secure Checkout</h3>
            <p className="muted-line">Complete your payment to unlock Premium features.</p>

            <div className="plan-row">
              <button
                type="button"
                className={`plan-btn ${selectedPlan === 'MONTHLY' ? 'active' : ''}`}
                onClick={() => setSelectedPlan('MONTHLY')}
              >
                Monthly
                <strong>$59</strong>
              </button>
              <button
                type="button"
                className={`plan-btn ${selectedPlan === 'YEARLY' ? 'active' : ''}`}
                onClick={() => setSelectedPlan('YEARLY')}
              >
                Yearly
                <strong>$499</strong>
              </button>
            </div>

            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void activatePremiumPlan();
              }}
            >
              <input
                placeholder="Cardholder name"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                required
              />
              <input
                placeholder="Card number"
                value={cardNumber}
                onChange={(e) =>
                  setCardNumber(
                    e.target.value
                      .replace(/[^\d]/g, '')
                      .slice(0, 16)
                      .replace(/(\d{4})(?=\d)/g, '$1 '),
                  )
                }
                required
              />
              <div className="payment-inline">
                <input
                  placeholder="MM/YY"
                  value={cardExpiry}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
                    if (digits.length <= 2) {
                      setCardExpiry(digits);
                    } else {
                      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
                    }
                  }}
                  required
                />
                <input
                  placeholder="CVC"
                  value={cardCvc}
                  onChange={(e) => setCardCvc(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                  required
                />
              </div>
              <button className="btn-primary" type="submit" disabled={activatingPremium}>
                {activatingPremium
                  ? 'Processing payment...'
                  : `Pay ${selectedPlan === 'YEARLY' ? '$499' : '$59'} and Activate`}
              </button>
            </form>
          </article>
        </section>
      )}
    </main>
  );
}

export default App;
