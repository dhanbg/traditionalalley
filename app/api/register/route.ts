import { NextRequest, NextResponse } from "next/server";
import { createData, fetchDataFromApi } from "@/utils/api";
import bcrypt from "bcryptjs";

export async function POST(request: NextRequest) {
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
    const body = await request.json();
    const { email, password, confirmPassword } = body;
    
    // Validation
    if (!email || !password || !confirmPassword) {
      return NextResponse.json(
        { error: "Email, password, and confirm password are required" },
        { status: 400 }
      );
    }
    
    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: "Passwords do not match" },
        { status: 400 }
      );
    }
    
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long" },
        { status: 400 }
      );
    }
    
    // Check if user already exists
    const existingUser = await fetchDataFromApi(
      `/api/user-data?filters[email][$eq]=${encodeURIComponent(email)}`
    );
    
    if (existingUser?.data && existingUser.data.length > 0) {
      return NextResponse.json(
        { error: "User with this email already exists" },
        { status: 409 }
      );
    }
    
    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    
    const userData = {
      data: {
        firstName: email.split('@')[0], // Use email prefix as default first name
        lastName: "",
        authUserId: `credentials_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        avatar: "",
        email: email,
        password: hashedPassword,
      }
    };
    
    const newUser = await createData("/api/user-data", userData);
    
    if (newUser?.data?.id) {
      const userBagData = {
        data: {
          Name: userData.data.firstName,
          user_datum: newUser.data.id
        }
      };
      
      await createData("/api/user-bags", userBagData);
    }
    
    // Don't return the password in the response
    const { password: _, ...userWithoutPassword } = newUser.data;
    
    return NextResponse.json({
      message: "User registered successfully",
      user: userWithoutPassword,
      requestId
    });
    
  } catch (error) {
    console.error(`❌ [${requestId}] Registration error:`, error.message);
    return NextResponse.json(
      { 
        error: "Failed to register user", 
        detail: error.message,
        requestId 
      },
      { status: 500 }
    );
  }
} 