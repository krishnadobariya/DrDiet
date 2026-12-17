import "server-only";
import {
  ProfileModel,
  type CreateAddressInput,
  type ProfileBundle,
  type UpdateProfileInput,
} from "@/models/profile.model";
import { AppError } from "@/lib/errors";

export const NUTRITION_DISCLAIMER_TEXT =
  "Meal recommendations are based on Dr Diet's configured meal and nutrition data. They are not medical diagnosis, treatment or personalised clinical advice. Customers with medical dietary needs should seek qualified professional guidance.";

export const ProfileService = {
  async getProfile(
    userId: string,
    email: string | null,
    phone: string | null = null
  ): Promise<ProfileBundle> {
    return ProfileModel.getBundle(userId, email, phone);
  },

  async updateProfile(
    userId: string,
    email: string | null,
    input: UpdateProfileInput,
    fallbackPhone: string | null = null
  ): Promise<ProfileBundle> {
    const existing = await ProfileModel.getBundle(userId, email, fallbackPhone);
    const alreadyAcceptedAt = existing.profile.disclaimerAcceptedAt;

    if (!alreadyAcceptedAt && !input.acceptDisclaimer) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Please accept the nutrition disclaimer before saving your preferences."
      );
    }

    const acceptedAt = alreadyAcceptedAt ?? new Date().toISOString();
    await ProfileModel.saveProfile(userId, email, input, acceptedAt);
    return ProfileModel.getBundle(userId, email, fallbackPhone);
  },

  async addAddress(userId: string, input: CreateAddressInput): Promise<{ id: string }> {
    const id = await ProfileModel.createAddress(userId, input);
    return { id };
  },

  async updateAddress(userId: string, addressId: string, input: CreateAddressInput): Promise<void> {
    await ProfileModel.updateAddress(userId, addressId, input);
  },

  async removeAddress(userId: string, addressId: string): Promise<void> {
    await ProfileModel.softDeleteAddress(userId, addressId);
  },
};
