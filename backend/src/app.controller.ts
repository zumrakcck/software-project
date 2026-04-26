import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { AppService } from './app.service';

@Controller('api')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  getHealth(): unknown {
    return this.appService.getHealth();
  }

  @Post('auth/register')
  register(
    @Body() body: { fullName: string; email: string; password: string },
  ): unknown {
    return this.appService.register(body);
  }

  @Post('auth/login')
  login(@Body() body: { email: string; password: string }): unknown {
    return this.appService.login(body);
  }

  @Patch('users/profile')
  updateProfile(@Body() body: { ownerId: string; fullName: string }): unknown {
    return this.appService.updateProfile(body);
  }

  @Post('pets')
  addPet(
    @Body()
    body: {
      ownerId: string;
      name: string;
      species: string;
      breed: string;
      imageUrl?: string;
      weightKg?: number;
    },
  ): unknown {
    return this.appService.addPet(body);
  }

  @Get('pets/:ownerId')
  getPets(@Param('ownerId') ownerId: string): unknown {
    return this.appService.getPets(ownerId);
  }

  @Patch('pets/:petId')
  editPet(
    @Param('petId') petId: string,
    @Body()
    body: {
      ownerId: string;
      name?: string;
      species?: string;
      breed?: string;
      imageUrl?: string;
      weightKg?: number;
    },
  ): unknown {
    return this.appService.editPet(petId, body);
  }

  @Delete('pets/:petId')
  deletePet(
    @Param('petId') petId: string,
    @Body() body: { ownerId: string },
  ): unknown {
    return this.appService.deletePet(petId, body.ownerId);
  }

  @Post('reminders')
  addReminder(
    @Body()
    body: {
      petId: string;
      title: string;
      remindAt: string;
    },
  ): unknown {
    return this.appService.addReminder(body);
  }

  @Get('reminders/:ownerId')
  getReminders(@Param('ownerId') ownerId: string): unknown {
    return this.appService.getReminders(ownerId);
  }

  @Delete('reminders/:reminderId')
  deleteReminder(
    @Param('reminderId') reminderId: string,
    @Body() body: { ownerId: string },
  ): unknown {
    return this.appService.deleteReminder(reminderId, body.ownerId);
  }

  @Post('ai/chat')
  chat(
    @Body() body: { ownerId: string; message: string; imageDataUrl?: string },
  ): unknown {
    return this.appService.chatWithAi(body);
  }

  @Get('activities/:ownerId/:petId')
  getActivities(
    @Param('ownerId') ownerId: string,
    @Param('petId') petId: string,
  ): unknown {
    return this.appService.getDailyActivities(ownerId, petId);
  }

  @Post('activities/toggle')
  toggleActivity(
    @Body() body: { ownerId: string; petId: string; activityType: string },
  ): unknown {
    return this.appService.toggleDailyActivity(body);
  }

  @Get('activities/tracker/:ownerId/:petId')
  getTracker(
    @Param('ownerId') ownerId: string,
    @Param('petId') petId: string,
  ): unknown {
    return this.appService.getDailyTracker(ownerId, petId);
  }

  @Post('activities/tracker')
  addTracker(
    @Body()
    body: {
      ownerId: string;
      petId: string;
      mood: string;
      appetite: string;
      energy: string;
      note?: string;
    },
  ): unknown {
    return this.appService.addDailyTrackerEntry(body);
  }

  @Patch('activities/tracker/:entryId')
  updateTracker(
    @Param('entryId') entryId: string,
    @Body()
    body: {
      ownerId: string;
      mood: string;
      appetite: string;
      energy: string;
      note?: string;
    },
  ): unknown {
    return this.appService.updateDailyTrackerEntry(entryId, body);
  }

  @Delete('activities/tracker/:entryId')
  deleteTracker(
    @Param('entryId') entryId: string,
    @Body() body: { ownerId: string },
  ): unknown {
    return this.appService.deleteDailyTrackerEntry(entryId, body.ownerId);
  }

  @Get('activities/album/:ownerId/:petId')
  getAlbum(
    @Param('ownerId') ownerId: string,
    @Param('petId') petId: string,
  ): unknown {
    return this.appService.getPetAlbum(ownerId, petId);
  }

  @Post('activities/album')
  addAlbum(
    @Body()
    body: {
      ownerId: string;
      petId: string;
      imageDataUrl: string;
      note?: string;
    },
  ): unknown {
    return this.appService.addPetAlbumEntry(body);
  }

  @Delete('activities/album/:entryId')
  deleteAlbum(
    @Param('entryId') entryId: string,
    @Body() body: { ownerId: string },
  ): unknown {
    return this.appService.deletePetAlbumEntry(entryId, body.ownerId);
  }

  @Post('locations/nearby')
  getNearbyLocations(
    @Body()
    body: {
      ownerId: string;
      lat: number;
      lon: number;
      radiusKm?: number;
    },
  ): unknown {
    return this.appService.findNearbyEmergencyPlaces(body);
  }

  @Post('billing/activate-premium')
  activatePremium(
    @Body() body: { ownerId: string; amount: number },
  ): unknown {
    return this.appService.activatePremium(body);
  }

  @Post('billing/cancel-premium')
  cancelPremium(@Body() body: { ownerId: string }): unknown {
    return this.appService.cancelPremium(body);
  }

  @Get('admin/summary')
  adminSummary(): unknown {
    return this.appService.adminSummary();
  }

  @Get('admin/users/:adminId')
  adminUsers(@Param('adminId') adminId: string): unknown {
    return this.appService.adminUsers(adminId);
  }

  @Patch('admin/users/:userId/premium')
  adminUpdatePremium(
    @Param('userId') userId: string,
    @Body() body: { adminId: string; premium: boolean },
  ): unknown {
    return this.appService.adminUpdatePremium(userId, body.adminId, body.premium);
  }

  @Get('admin/reports/:adminId')
  adminReports(@Param('adminId') adminId: string): unknown {
    return this.appService.adminReports(adminId);
  }
}
