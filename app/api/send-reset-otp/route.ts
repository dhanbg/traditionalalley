import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { fetchDataFromApi, updateData } from "@/utils/api";
import { sendResetPasswordOTP } from "@/utils/email";

export async function POST(request: NextRequest) {
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
    const { email: rawEmail } = await request.json();
    const email = String(rawEmail || "").trim().toLowerCase();
    
    if (!email) {
      return NextResponse.json(
        { error: "Email is required", requestId },
        { status: 400 }
      );
    }

    // Check if user exists (get the most recent one)
    const userResponse = await fetchDataFromApi(
      `/api/user-data?filters[email][$eqi]=${encodeURIComponent(email)}&sort=createdAt:desc`
    );

    if (!userResponse?.data || userResponse.data.length === 0) {
      return NextResponse.json(
        { error: "User not found with this email address", requestId },
        { status: 404 }
      );
    }

    const user = userResponse.data[0];

    // Generate cryptographically secure 6-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    // Update user with reset OTP
    const updatePayload = {
      data: {
        otp: otp,
        otpExpiry: otpExpiry.toISOString(),
      }
    };

    await updateData(`/api/user-data/${user.documentId}`, updatePayload);

    const emailResult = await sendResetPasswordOTP(
      email, 
      otp, 
      user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : undefined
    );

    if (emailResult.success) {
      return NextResponse.json({
        message: "Reset OTP sent successfully to your email address",
        requestId
      });
    } else {
      console.error(`❌ [${requestId}] Send Reset OTP: Failed to send email:`, emailResult.error);
      return NextResponse.json(
        { error: "Failed to send email. Please try again later.", requestId },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error(`❌ [${requestId}] Send Reset OTP error:`, error);
    return NextResponse.json(
      { error: "Failed to send reset OTP", requestId },
      { status: 500 }
    );
  }
} 