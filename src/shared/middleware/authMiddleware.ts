import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { prisma } from "../../lib/prisma.js";
import AppError from "../utils/AppError.js";
import env from "../../config/env.js";
import { UserStatus } from "../../../generated/prisma/client.js";

interface DecodedToken extends JwtPayload {
  id: string;
  role: string;
}

const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = req.cookies?.token;
  if (!token) {
    return next(new AppError("Unauthorized, token missing", 401));
  }

  let decoded: DecodedToken;
  try {
    decoded = jwt.verify(token, env.jwtSecret) as DecodedToken;
  } catch (err) {
    return next(new AppError("Invalid or expired token", 401));
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        isEmailVerified: true,
      },
    });
    if (!user) {
      return next(new AppError("User not found", 404));
    }

    if (user.status === UserStatus.SUSPENDED) {
      return next(new AppError("Your account has been suspended", 403));
    }

    if (user.status === UserStatus.BANNED) {
      return next(new AppError("Your account has been banned", 403));
    }

    (req as any).user = user;

    next();
  } catch (err) {
    return next(err);
  }
};

export default authMiddleware;