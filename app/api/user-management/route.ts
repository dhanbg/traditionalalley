import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createData, fetchDataFromApi, updateData } from "@/utils/api";
import { sanitizeUserRecord } from "@/lib/sanitizeUser";

export async function POST(request: NextRequest) {
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user;
    
    // Check if user already exists by authUserId
    const existingUser = await fetchDataFromApi(
      `/api/user-data?filters[authUserId][$eq]=${encodeURIComponent(user.id)}`
    );

    if (existingUser?.data && existingUser.data.length > 0) {
      return NextResponse.json({ 
        message: "User already exists", 
        user: sanitizeUserRecord(existingUser.data[0]),
        created: false,
        requestId,
      });
    }

    // If not found by authUserId, check if user exists by email (for users created during registration)
    if (user.email) {
      const existingUserByEmail = await fetchDataFromApi(
        `/api/user-data?filters[email][$eqi]=${encodeURIComponent(user.email)}`
      );

      if (existingUserByEmail?.data && existingUserByEmail.data.length > 0) {
        const userData = existingUserByEmail.data[0];
        try {
          const updatedUser = await updateData(`/api/user-data/${userData.documentId}`, {
            data: { authUserId: user.id }
          });
          return NextResponse.json({ 
            message: "User authUserId updated", 
            user: sanitizeUserRecord(updatedUser.data),
            created: false,
            updated: true,
            requestId,
          });
        } catch (updateError) {
          console.error(`❌ [${requestId}] User management: Error updating authUserId:`, updateError);
        }
      }
    }

    const userData = {
      data: {
        firstName: user.name?.split(' ')[0] || "User",
        lastName: user.name?.split(' ').slice(1).join(' ') || "",
        authUserId: user.id,
        avatar: user.image || "",
        email: user.email || "",
      }
    };

    const newUser = await createData("/api/user-data", userData);
    
    if (newUser?.data?.id) {
      const userBagData = {
        data: {
          Name: `${userData.data.firstName} ${userData.data.lastName}`.trim(),
          user_datum: newUser.data.documentId
        }
      };
      await createData("/api/user-bags", userBagData);
    }

    return NextResponse.json({ 
      message: "User created successfully", 
      user: sanitizeUserRecord(newUser.data),
      created: true,
      requestId,
    });

  } catch (error) {
    console.error(`❌ [${requestId}] User management error:`, error);
    return NextResponse.json(
      { error: "Failed to manage user", requestId },
      { status: 500 }
    );
  }
}