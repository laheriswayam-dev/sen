/**
 * EDU-INSIGHT — Environment Configuration & Production Readiness Validator
 * Validates critical runtime configuration without ever logging or exposing secrets.
 * Enforces Supabase PostgreSQL configuration and cryptographic secret hygiene.
 */

export interface EnvValidationResult {
  isValid: boolean;
  isProduction: boolean;
  errors: string[];
  warnings: string[];
  sanitizedSummary: {
    nodeEnv: string;
    hasSupabaseUrl: boolean;
    hasSupabaseServiceRoleKey: boolean;
    hasAuthSecret: boolean;
    authSecretLengthAdequate: boolean;
  };
}

export function validateEnvironment(): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const nodeEnv = process.env.NODE_ENV || "development";
  const isProduction = nodeEnv === "production";

  // 1. Validate Supabase PostgreSQL configuration
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY)?.trim();

  let hasSupabaseUrl = false;
  let hasSupabaseServiceRoleKey = false;

  if (!supabaseUrl) {
    if (isProduction) {
      errors.push("SUPABASE_URL is required in production environment.");
    } else {
      warnings.push("SUPABASE_URL is unconfigured. Supabase database calls will fail.");
    }
  } else {
    hasSupabaseUrl = true;
    if (!supabaseUrl.startsWith("https://")) {
      errors.push("SUPABASE_URL must begin with 'https://' for secure HTTPS access.");
    }
    if (supabaseUrl.includes("<") || supabaseUrl.includes(">")) {
      errors.push("SUPABASE_URL contains unreplaced placeholder credentials.");
    }
  }

  if (!supabaseServiceKey) {
    if (isProduction) {
      errors.push("SUPABASE_SERVICE_ROLE_KEY is required in production environment.");
    } else {
      warnings.push("SUPABASE_SERVICE_ROLE_KEY is unconfigured. Database calls will fail.");
    }
  } else {
    hasSupabaseServiceRoleKey = true;
    if (supabaseServiceKey.includes("<") || supabaseServiceKey.includes(">")) {
      errors.push("SUPABASE_SERVICE_ROLE_KEY contains unreplaced placeholder credentials.");
    }
    if (supabaseServiceKey.length < 20) {
      errors.push("SUPABASE_SERVICE_ROLE_KEY appears invalid or truncated.");
    }
  }

  // 2. Validate AUTH_SECRET / NEXTAUTH_SECRET
  const authSecret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  const hasAuthSecret = Boolean(authSecret);
  const isDevDefaultSecret =
    authSecret === "edu_insight_development_jwt_secret_key_minimum_32_bytes_long_safe";
  const authSecretLengthAdequate = Boolean(authSecret && authSecret.length >= 32);

  if (isProduction) {
    if (!authSecret) {
      errors.push("AUTH_SECRET is required in production environment.");
    } else if (isDevDefaultSecret) {
      errors.push("AUTH_SECRET is set to the default development secret key in production.");
    } else if (authSecret.length < 32) {
      errors.push("AUTH_SECRET must be at least 32 characters (256 bits) long for cryptographic security.");
    }
  } else {
    if (!authSecret) {
      warnings.push("AUTH_SECRET not set; falling back to development default secret.");
    } else if (authSecret.length < 32) {
      warnings.push("AUTH_SECRET is shorter than 32 characters.");
    }
  }

  return {
    isValid: errors.length === 0,
    isProduction,
    errors,
    warnings,
    sanitizedSummary: {
      nodeEnv,
      hasSupabaseUrl,
      hasSupabaseServiceRoleKey,
      hasAuthSecret,
      authSecretLengthAdequate,
    },
  };
}
