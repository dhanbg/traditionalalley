import { NextRequest, NextResponse } from "next/server";
import { fetchDataFromApi, updateData } from "@/utils/api";
import bcrypt from "bcryptjs";
import { hashPassword } from "better-auth/crypto";
import { getPool } from "@/lib/db";

const MIN_PASSWORD_LENGTH = 8;

async function syncPasswordToNeonAuth(email: string, newPassword: string) {
  const pool = getPool();
  const neonUserRes = await pool.query(
    `SELECT id FROM neon_auth."user" WHERE LOWER(email) = $1 LIMIT 1`,
    [email]
  );
  const neonUserId = neonUserRes.rows[0]?.id;
  if (!neonUserId) return;

  const neonPasswordHash = await hashPassword(newPassword);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updRes = await client.query(
      `UPDATE neon_auth.account
       SET password = $1, "updatedAt" = NOW()
       WHERE "userId" = $2 AND "providerId" = 'credential'`,
      [neonPasswordHash, neonUserId]
    );
    if ((updRes.rowCount ?? 0) === 0) {
      await client.query(
        `INSERT INTO neon_auth.account ("accountId", "providerId", "userId", password, "createdAt", "updatedAt")
         VALUES ($1, 'credential', $2, $3, NOW(), NOW())`,
        [String(neonUserId), neonUserId, neonPasswordHash]
      );
    }
    // Revoke existing sessions after a password reset
    await client.query(`DELETE FROM neon_auth.session WHERE "userId" = $1`, [neonUserId]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function POST(request: NextRequest) {
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
    const { email: rawEmail, resetToken, newPassword } = await request.json();
    const email = String(rawEmail || "").trim().toLowerCase();
    
    if (!email || !resetToken || !newPassword) {
      return NextResponse.json(
        { error: "Email, reset token, and new password are required", requestId },
        { status: 400 }
      );
    }

    if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`, requestId },
        { status: 400 }
      );
    }

    // Find user by email (get the most recent one)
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

    // Check if reset token matches
    if (!user.resetToken || user.resetToken !== resetToken) {
      return NextResponse.json(
        { error: "Invalid or expired reset token", requestId },
        { status: 400 }
      );
    }

    // Check if reset token has expired
    const now = new Date();
    const resetTokenExpiry = new Date(user.resetTokenExpiry);
    
    if (now > resetTokenExpiry) {
      return NextResponse.json(
        { error: "Reset token has expired. Please start the password reset process again.", requestId },
        { status: 400 }
      );
    }

    // Sync to Neon Auth first so we don't clear resetToken if syncing fails
    await syncPasswordToNeonAuth(email, String(newPassword));

    // Hash the new password
    const hashedPassword = await bcrypt.hash(String(newPassword), 10);

    // Update user with new password and clear reset token
    const updatePayload = {
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
      }
    };

    await updateData(`/api/user-data/${user.documentId}`, updatePayload);

    return NextResponse.json({
      message: "Password reset successfully. You can now login with your new password.",
      requestId
    });

  } catch (error) {
    console.error(`❌ [${requestId}] Reset Password error:`, error);
    return NextResponse.json(
      { error: "Failed to reset password", requestId },
      { status: 500 }
    );
  }
} 