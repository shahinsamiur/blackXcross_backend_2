import { OAuth2Client } from "google-auth-library";
import AppError from "../../shared/utils/AppError.js";
import env from "../../config/env.js";
import { AuthProvider } from "../../../generated/prisma/client.js";
import { SocialProfile } from "./authTypes.js";

const FACEBOOK_GRAPH_URL = "https://graph.facebook.com";

interface FacebookDebugResponse {
  data?: { is_valid?: boolean; app_id?: string; user_id?: string };
}

interface FacebookProfileResponse {
  id?: string;
  name?: string;
  email?: string;
  picture?: { data?: { url?: string } };
}

const googleClient = new OAuth2Client();

export const verifyGoogleToken = async (
  idToken: string,
): Promise<SocialProfile> => {
  if (!env.googleClientId) {
    throw new AppError("Google sign-in is not configured", 503);
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError("Invalid Google token", 401);
  }

  if (!payload?.sub || !payload.email) {
    throw new AppError("Invalid Google token", 401);
  }
  if (!payload.email_verified) {
    throw new AppError("Your Google email address is not verified", 400);
  }

  return {
    provider: AuthProvider.GOOGLE,
    providerAccountId: payload.sub,
    email: payload.email,
    name: payload.name ?? payload.email.split("@")[0],
    avatar: payload.picture,
  };
};

const fetchFacebookJson = async <T>(
  path: string,
  params: Record<string, string>,
): Promise<T> => {
  const response = await fetch(
    `${FACEBOOK_GRAPH_URL}${path}?${new URLSearchParams(params).toString()}`,
  );
  if (!response.ok) {
    throw new AppError("Invalid Facebook token", 401);
  }
  return (await response.json()) as T;
};

export const verifyFacebookToken = async (
  accessToken: string,
): Promise<SocialProfile> => {
  if (!env.facebookAppId || !env.facebookAppSecret) {
    throw new AppError("Facebook sign-in is not configured", 503);
  }

  try {
    const debug = await fetchFacebookJson<FacebookDebugResponse>(
      "/debug_token",
      {
        input_token: accessToken,
        access_token: `${env.facebookAppId}|${env.facebookAppSecret}`,
      },
    );
    if (!debug.data?.is_valid || debug.data.app_id !== env.facebookAppId) {
      throw new AppError("Invalid Facebook token", 401);
    }

    const profile = await fetchFacebookJson<FacebookProfileResponse>("/me", {
      fields: "id,name,email,picture.type(large)",
      access_token: accessToken,
    });
    if (!profile.id || profile.id !== debug.data.user_id) {
      throw new AppError("Invalid Facebook token", 401);
    }
    if (!profile.email) {
      throw new AppError(
        "Your Facebook account has no email address. Please sign up with email instead",
        400,
      );
    }

    return {
      provider: AuthProvider.FACEBOOK,
      providerAccountId: profile.id,
      email: profile.email,
      name: profile.name ?? profile.email.split("@")[0],
      avatar: profile.picture?.data?.url,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Could not reach Facebook. Please try again", 502);
  }
};