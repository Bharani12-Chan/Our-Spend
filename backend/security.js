
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import {
  Household,
  User,
  publicUser,
  CATEGORIES,
  PAYMENT_METHODS,
  EXPENSE_TYPES,
  MAX_AMOUNT,
} from "./models.js";

export const COOKIE_NAME = "ourspend_session";

export const START_DATE =
  process.env.TRACKING_START_DATE ||
  "2026-12-01";

export const TIMEZONE =
  process.env.TIMEZONE ||
  "Asia/Kolkata";

export const PRODUCTION =
  process.env.NODE_ENV === "production";

const SESSION_SECONDS = 7 * 24 * 60 * 60;

const rounds = Number(
  process.env.BCRYPT_ROUNDS || 10
);

export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// =========================================
// BASIC VALIDATION
// =========================================

export function cleanText(
  value,
  maxLength,
  required = true
) {
  if (
    value !== undefined &&
    typeof value !== "string"
  ) {
    throw httpError(400, "Invalid text value.");
  }

  const text = (value || "").trim();

  if (
    (required && !text) ||
    text.length > maxLength
  ) {
    throw httpError(400, "Invalid text length.");
  }

  return text;
}

export function validateAmount(
  value,
  minimum = 1
) {
  if (
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > MAX_AMOUNT
  ) {
    throw httpError(
      400,
      "Enter a valid amount in integer paise."
    );
  }

  return value;
}

export function validateId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) {
    throw httpError(400, "Invalid record ID.");
  }

  return value;
}

export function validateEmail(value) {
  const email = cleanText(
    value,
    254
  ).toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError(
      400,
      "Invalid email address."
    );
  }

  return email;
}

export function validatePassword(value) {
  if (
    typeof value !== "string" ||
    value.length < 12 ||
    Buffer.byteLength(value, "utf8") > 72 ||
    /replace_with|your_password|placeholder/i.test(value)
  ) {
    throw new Error(
      "Use a real, unique password between 12 and 72 bytes."
    );
  }

  return value;
}

// =========================================
// DATE VALIDATION
// =========================================

export function today() {
  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const get = type =>
    parts.find(p => p.type === type).value;

  return [
    get("year"),
    get("month"),
    get("day"),
  ].join("-");
}

export function validateCalendarDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw httpError(400, "Invalid date format.");
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw httpError(
      400,
      "Invalid calendar date."
    );
  }

  return value;
}

export function validateExpenseDate(
  value,
  startDate = START_DATE
) {
  validateCalendarDate(value);

  if (value < startDate) {
    throw httpError(
      400,
      `Tracking begins on ${startDate}.`
    );
  }

  if (value > today()) {
    throw httpError(
      400,
      "Future expenses cannot be recorded."
    );
  }

  return value;
}

export function validateMonth(
  month,
  startDate = START_DATE
) {
  if (
    typeof month !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  ) {
    throw httpError(400, "Invalid month.");
  }

  validateCalendarDate(`${month}-01`);

  if (month < startDate.slice(0, 7)) {
    throw httpError(
      400,
      "Month is before the tracking period."
    );
  }

  return month;
}

// =========================================
// EXPENSE DATA VALIDATION
// =========================================

export function expenseData(
  body,
  startDate = START_DATE
) {
  if (
    !CATEGORIES.includes(body.category) ||
    !PAYMENT_METHODS.includes(body.paymentMethod) ||
    !EXPENSE_TYPES.includes(body.expenseType)
  ) {
    throw httpError(
      400,
      "Invalid expense category or payment details."
    );
  }

  return {
    date: validateExpenseDate(
      body.date,
      startDate
    ),

    amountPaise: validateAmount(
      body.amountPaise
    ),

    category: body.category,

    description: cleanText(
      body.description,
      250,
      false
    ),

    paymentMethod: body.paymentMethod,

    expenseType: body.expenseType,
  };
}

// =========================================
// PASSWORD SECURITY
// =========================================

let dummyHash;

export async function hashPassword(password) {
  return bcrypt.hash(password, rounds);
}

export async function verifyCredentials(
  email,
  password
) {
  const user = await User.findOne({
    email,
  }).select(
    "+passwordHash +sessionVersion"
  );

  // A dummy hash reduces timing differences
  // between existing and unknown accounts.

  const hash =
    user?.passwordHash || dummyHash;

  const valid = await bcrypt.compare(
    password,
    hash
  );

  if (!user || !user.active || !valid) {
    throw httpError(
      401,
      "Incorrect email or password."
    );
  }

  return user;
}

// =========================================
// SESSION COOKIE
// =========================================

function cookieOptions() {
  return {
    httpOnly: true,
    secure: PRODUCTION,
    sameSite: "strict",
    path: "/",
  };
}

export function createSession(res, user) {
  const token = jwt.sign(
    {
      sub: String(user._id),
      version: user.sessionVersion || 0,
    },

    process.env.JWT_SECRET,

    {
      algorithm: "HS256",
      expiresIn: SESSION_SECONDS,
      issuer: "ourspend",
      audience: "ourspend-web",
    }
  );

  res.cookie(
    COOKIE_NAME,
    token,
    {
      ...cookieOptions(),
      maxAge: SESSION_SECONDS * 1000,
    }
  );
}

export function clearSession(res) {
  res.clearCookie(
    COOKIE_NAME,
    cookieOptions()
  );
}

// =========================================
// PROTECTED ROUTES
// =========================================

export async function requireAuth(
  req,
  res,
  next
) {
  const token = req.cookies[COOKIE_NAME];

  if (!token) {
    throw httpError(
      401,
      "Please sign in."
    );
  }

  let decoded;

  try {
    decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
        issuer: "ourspend",
        audience: "ourspend-web",
      }
    );
  } catch {
    clearSession(res);

    throw httpError(
      401,
      "Your session has expired."
    );
  }

  if (
    typeof decoded.sub !== "string" ||
    !mongoose.isObjectIdOrHexString(decoded.sub)
  ) {
    throw httpError(
      401,
      "Invalid session."
    );
  }

  const user = await User.findById(
    decoded.sub
  ).select("+sessionVersion");

  if (
    !user ||
    !user.active ||
    decoded.version !== user.sessionVersion
  ) {
    clearSession(res);

    throw httpError(
      401,
      "Please sign in again."
    );
  }

  req.user = user;

  req.household = await Household.findById(
    user.householdId
  ).lean();

  if (!req.household) {
    throw httpError(
      403,
      "Household is unavailable."
    );
  }

  next();
}

// =========================================
// REQUEST ORIGIN PROTECTION
// =========================================

export function originProtection(
  req,
  res,
  next
) {
  if (
    ["GET", "HEAD", "OPTIONS"].includes(
      req.method
    )
  ) {
    return next();
  }

  const allowed = new Set();

  for (const value of [
    process.env.APP_ORIGIN,
    process.env.RENDER_EXTERNAL_URL,

    ...(!PRODUCTION
      ? [
          "http://localhost:5173",
          "http://localhost:5000",
        ]
      : []),
  ]) {
    if (value) {
      allowed.add(
        new URL(value).origin
      );
    }
  }

  const origin = req.get("origin");

  if (!origin || !allowed.has(origin)) {
    throw httpError(
      403,
      "Untrusted request origin."
    );
  }

  next();
}

// =========================================
// STARTUP CONFIGURATION
// =========================================

export function validateConfig() {
  if (!process.env.MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is required."
    );
  }

  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 64 ||
    /replace_with|placeholder/i.test(
      process.env.JWT_SECRET
    )
  ) {
    throw new Error(
      "Set a strong JWT_SECRET of at least 64 characters."
    );
  }

  if (
    !Number.isInteger(rounds) ||
    rounds < 10 ||
    rounds > 12
  ) {
    throw new Error(
      "BCRYPT_ROUNDS must be between 10 and 12."
    );
  }

  validateCalendarDate(START_DATE);

  new Intl.DateTimeFormat(
    "en-IN",
    { timeZone: TIMEZONE }
  ).format();

  const husbandEmail = validateEmail(
    process.env.HUSBAND_EMAIL
  );

  const wifeEmail = validateEmail(
    process.env.WIFE_EMAIL
  );

  if (husbandEmail === wifeEmail) {
    throw new Error(
      "Both accounts must use different emails."
    );
  }

  const husbandPassword = validatePassword(
    process.env.HUSBAND_PASSWORD
  );

  const wifePassword = validatePassword(
    process.env.WIFE_PASSWORD
  );

  if (husbandPassword === wifePassword) {
    throw new Error(
      "Both accounts must use different passwords."
    );
  }
}

// =========================================
// CREATE TWO PRIVATE ACCOUNTS
// =========================================

export async function seedAccounts() {
  const household =
    await Household.findOneAndUpdate(
      { key: "ourspend-private-home" },

      {
        $setOnInsert: {
          name: cleanText(
            process.env.HOUSEHOLD_NAME ||
            "Our Little Family",
            100
          ),

          startDate: START_DATE,
          timezone: TIMEZONE,
          currency: "INR",
        },
      },

      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      }
    );

  if (
    household.startDate !== START_DATE ||
    household.timezone !== TIMEZONE
  ) {
    throw new Error(
      "Existing household date or timezone does not match configuration."
    );
  }

  const accounts = [
    {
      role: "husband",

      name: process.env.HUSBAND_NAME ||
        "Husband",

      email: validateEmail(
        process.env.HUSBAND_EMAIL
      ),

      password: process.env.HUSBAND_PASSWORD,
    },

    {
      role: "wife",

      name: process.env.WIFE_NAME ||
        "Wife",

      email: validateEmail(
        process.env.WIFE_EMAIL
      ),

      password: process.env.WIFE_PASSWORD,
    },
  ];

  for (const account of accounts) {
    const exists = await User.findOne({
      householdId: household._id,
      role: account.role,
    });

    if (exists) {
      console.log(
        `${account.role} account already exists.`
      );

      continue;
    }

    const passwordHash =
      await hashPassword(account.password);

    await User.create({
      householdId: household._id,

      name: cleanText(
        account.name,
        50
      ),

      email: account.email,

      passwordHash,

      role: account.role,

      theme: "light",

      active: true,
    });

    console.log(
      `${account.role} account created.`
    );
  }

  dummyHash = await hashPassword(
    "ourspend-internal-dummy-value"
  );
}

export { publicUser };
