
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const CATEGORIES = [
  "Groceries",
  "Food & Dining",
  "Travel",
  "Fuel",
  "Rent",
  "Electricity",
  "Shopping",
  "Healthcare",
  "Entertainment",
  "Education",
  "Bills & Recharge",
  "Family",
  "Home",
  "Other",
];

export const PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Debit Card",
  "Credit Card",
  "Bank Transfer",
];

export const EXPENSE_TYPES = ["Need", "Want"];

export const MAX_AMOUNT = 10000000000;

const objectId = Schema.Types.ObjectId;

function amountField(min = 0) {
  return {
    type: Number,
    required: true,
    min,
    max: MAX_AMOUNT,
    validate: {
      validator: Number.isSafeInteger,
      message: "Amount must be integer paise.",
    },
  };
}

function householdField() {
  return {
    type: objectId,
    ref: "Household",
    required: true,
    immutable: true,
  };
}

// =========================================
// HOUSEHOLD
// =========================================

const householdSchema = new Schema(
  {
    key: {
      type: String,
      unique: true,
      required: true,
      immutable: true,
    },

    name: {
      type: String,
      trim: true,
      required: true,
      maxlength: 100,
    },

    startDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },

    currency: {
      type: String,
      default: "INR",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// =========================================
// USER
// =========================================

const userSchema = new Schema(
  {
    householdId: householdField(),

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ["husband", "wife"],
      required: true,
      immutable: true,
    },

    theme: {
      type: String,
      enum: ["light", "dark"],
      default: "light",
    },

    active: {
      type: Boolean,
      default: true,
    },

    sessionVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.index(
  { householdId: 1, role: 1 },
  { unique: true }
);

// =========================================
// EXPENSE
// =========================================

const expenseSchema = new Schema(
  {
    householdId: householdField(),

    createdBy: {
      type: objectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    amountPaise: amountField(1),

    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
    },

    expenseType: {
      type: String,
      enum: EXPENSE_TYPES,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

expenseSchema.index({
  householdId: 1,
  date: -1,
  createdAt: -1,
});

expenseSchema.index({
  householdId: 1,
  createdBy: 1,
  date: -1,
});

// =========================================
// MONTHLY BUDGET
// =========================================

const budgetSchema = new Schema(
  {
    householdId: householdField(),

    month: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },

    amountPaise: amountField(0),
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

budgetSchema.index(
  { householdId: 1, month: 1 },
  { unique: true }
);

// =========================================
// SAVINGS GOAL
// =========================================

const goalSchema = new Schema(
  {
    householdId: householdField(),

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    targetPaise: amountField(1),

    savedPaise: {
      ...amountField(0),
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

goalSchema.index({
  householdId: 1,
  createdAt: -1,
});

// =========================================
// EXPORT MODELS
// =========================================

export const Household = model(
  "Household",
  householdSchema
);

export const User = model(
  "User",
  userSchema
);

export const Expense = model(
  "Expense",
  expenseSchema
);

export const Budget = model(
  "Budget",
  budgetSchema
);

export const Goal = model(
  "Goal",
  goalSchema
);

export async function initializeIndexes() {
  await Promise.all([
    Household.init(),
    User.init(),
    Expense.init(),
    Budget.init(),
    Goal.init(),
  ]);
}

export function publicUser(user) {
  return {
    _id: String(user._id),
    householdId: String(user.householdId),
    name: user.name,
    email: user.email,
    role: user.role,
    theme: user.theme,
  };
}
