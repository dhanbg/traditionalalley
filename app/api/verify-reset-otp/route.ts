import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { fetchDataFromApi, updateData } from "@/utils/api";

export async function POST(request: NextRequest) {
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
    const { email: rawEmail, otp } = await request.json();
    const email = String(rawEmail || "").trim().toLowerCase();
    
    if (!email || !otp) {
      return NextResponse.json(
        { error: "Email and OTP are required", requestId },
        { status: 400 }
      );
    }

    // Find user by exact email (case-insensitive, most recent)
    const userResponse = await fetchDataFromApi(
      `/api/user-data?filters[email][$eqi]=${encodeURIComponent(email)}&sort=createdAt:desc`
    );

    if (!userResponse?.data || userResponse.data.length === 0) {
      return NextResponse.json(
        { error: "User not found", requestId },
        { status: 404 }
      );
    }

    const user = userResponse.data[0];

    // Check if OTP matches
    if (!user.otp || user.otp !== otp) {
      return NextResponse.json(
        { error: "Invalid OTP", requestId },
        { status: 400 }
      );
    }

    // Check if OTP has expired
    const now = new Date();
    const otpExpiry = new Date(user.otpExpiry);
    
    if (now > otpExpiry) {
      return NextResponse.json(
        { error: "OTP has expired. Please request a new one.", requestId },
        { status: 400 }
      );
    }

    // Generate cryptographically secure reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now

    // Update user with reset token and clear OTP
    const updatePayload = {
      data: {
        otp: null,
        otpExpiry: null,
        resetToken: resetToken,
        resetTokenExpiry: resetTokenExpiry.toISOString(),
      }
    };

    await updateData(`/api/user-data/${user.documentId}`, updatePayload);

    return NextResponse.json({
      message: "OTP verified successfully. You can now reset your password.",
      resetToken: resetToken,
      requestId
    });

  } catch (error) {
    console.error(`❌ [${requestId}] Verify Reset OTP error:`, error);
    return NextResponse.json(
      { error: "Failed to verify OTP", requestId },
      { status: 500 }
    );
  }
} 