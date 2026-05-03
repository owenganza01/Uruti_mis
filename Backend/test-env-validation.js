/**
 * Test script to validate the environment configuration
 * Run: node test-env-validation.js
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file
dotenv.config({ path: path.join(__dirname, '.env') });

console.log('\n📋 Environment Validation Test\n');
console.log('Checking required variables...\n');

const REQUIRED = [
  'JWT_SECRET',
  'ENCRYPTION_KEY',
  'DB_HOST',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
];

const REQUIRED_IN_PRODUCTION = [
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'OKTA_DOMAIN',
  'OKTA_CLIENT_ID',
  'OKTA_CLIENT_SECRET',
];

let errors = [];
let warnings = [];
let passed = [];

// Check required in all environments
console.log('✓ Required in all environments:');
for (const key of REQUIRED) {
  const value = process.env[key];
  if (!value || value.trim() === '') {
    errors.push(`  ❌ ${key} is missing or empty`);
  } else {
    passed.push(`  ✅ ${key}`);
  }
}
passed.forEach(p => console.log(p));

// Check length of ENCRYPTION_KEY
if (process.env.ENCRYPTION_KEY && process.env.ENCRYPTION_KEY.length !== 32) {
  errors.push(`❌ ENCRYPTION_KEY length is ${process.env.ENCRYPTION_KEY.length}, must be 32 characters`);
} else if (process.env.ENCRYPTION_KEY) {
  console.log('  ✅ ENCRYPTION_KEY length is correct (32 chars)');
}

// Check JWT_SECRET length
if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  errors.push(`❌ JWT_SECRET is only ${process.env.JWT_SECRET.length} characters, must be at least 32`);
} else if (process.env.JWT_SECRET) {
  console.log(`  ✅ JWT_SECRET length is valid (${process.env.JWT_SECRET.length} chars)`);
}

// Dev environment checks
console.log('\n✓ Development environment warnings:');
if (process.env.NODE_ENV !== 'production') {
  if (!process.env.SMTP_HOST) {
    warnings.push('  ⚠️  SMTP_HOST not set — email features disabled');
  } else {
    console.log('  ✅ SMTP_HOST is set');
  }
  if (!process.env.OKTA_DOMAIN) {
    warnings.push('  ⚠️  OKTA_DOMAIN not set — SSO unavailable');
  } else {
    console.log('  ✅ OKTA_DOMAIN is set');
  }
}

// Production check
if (process.env.NODE_ENV === 'production') {
  console.log('\n✓ Production environment checks:');
  for (const key of REQUIRED_IN_PRODUCTION) {
    if (!process.env[key]) {
      errors.push(`❌ ${key} required in production but missing`);
    } else {
      console.log(`  ✅ ${key} is set`);
    }
  }
}

// Summary
console.log('\n' + '='.repeat(50));
if (errors.length > 0) {
  console.log('\n🚨 ERRORS FOUND:\n');
  errors.forEach(e => console.log(e));
}
if (warnings.length > 0) {
  console.log('\n⚠️  WARNINGS:\n');
  warnings.forEach(w => console.log(w));
}

if (errors.length === 0) {
  console.log('\n✅ ALL CHECKS PASSED!\n');
  process.exit(0);
} else {
  console.log('\n❌ FIX ERRORS ABOVE\n');
  process.exit(1);
}
