
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  User,
  Expense,
  Budget,
  Goal,
  publicUser,
} from "./models.js";

import {
  httpError,
  cleanText,
  validateAmount,
  validateId,
  validateEmail,
  validateMonth,
  expenseData,
  verifyCredentials,
  createSession,
  clearSession,
  requireAuth,
} from "./security.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    message:
      "Too many login attempts. Try again later.",
  },
});

const mutationLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message:
      "Too many updates. Please try again shortly.",
  },
});

function body(req) {
  if (
    !req.body ||
    typeof req.body !== "object" ||
    Array.isArray(req.body)
  ) {
    throw httpError(
      400,
      "A valid JSON body is required."
    );
  }

  return req.body;
}

// =========================================
// 1. LOGIN
// =========================================

router.post(
  "/auth/login",
  loginLimiter,
  async (req, res) => {
    const values = body(req);

    const email = validateEmail(
      values.email
    );

    const password = values.password;

    if (
      typeof password !== "string" ||
      !password ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      throw httpError(
        401,
        "Incorrect email or password."
      );
    }

    const user = await verifyCredentials(
      email,
      password
    );

    createSession(res, user);

    res.json(publicUser(user));
  }
);

// =========================================
// 2. LOGOUT
// =========================================

router.post(
  "/auth/logout",
  (req, res) => {
    clearSession(res);

    res.json({
      message: "Logged out.",
    });
  }
);

// All remaining API routes require login.

router.use(requireAuth);

router.use((req, res, next) => {
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(
      req.method
    )
  ) {
    return mutationLimiter(
      req,
      res,
      next
    );
  }

  next();
});

// =========================================
// 3. CURRENT USER
// =========================================

router.get(
  "/auth/me",
  (req, res) => {
    res.json(
      publicUser(req.user)
    );
  }
);

// =========================================
// 4. SHARED HOUSEHOLD SNAPSHOT
// =========================================

router.get(
  "/household/snapshot",
  async (req, res) => {
    const householdId =
      req.user.householdId;

    const [
      users,
      expenses,
      budgets,
      goals,
    ] = await Promise.all([
      User.find({
        householdId,
        active: true,
      })
        .select(
          "_id name role email theme householdId"
        )
        .sort({ role: 1 })
        .lean(),

      Expense.find({
        householdId,
      })
        .sort({
          date: -1,
          createdAt: -1,
        })
        .lean(),

      Budget.find({
        householdId,
      })
        .sort({ month: -1 })
        .lean(),

      Goal.find({
        householdId,
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    res.json({
      household: req.household,
      users,
      expenses,
      budgets,
      goals,
    });
  }
);

// =========================================
// 5. CREATE EXPENSE
// =========================================

router.post(
  "/expenses",
  async (req, res) => {
    const values = expenseData(
      body(req),
      req.household.startDate
    );

    const expense = await Expense.create({
      householdId: req.user.householdId,

      createdBy: req.user._id,

      ...values,
    });

    res.status(201).json(expense);
  }
);

// =========================================
// 6. UPDATE OWN EXPENSE
// =========================================

router.put(
  "/expenses/:id",
  async (req, res) => {
    const id = validateId(
      req.params.id
    );

    const values = expenseData(
      body(req),
      req.household.startDate
    );

    const expense =
      await Expense.findOneAndUpdate(
        {
          _id: id,

          householdId:
            req.user.householdId,

          createdBy: req.user._id,
        },

        {
          $set: values,
        },

        {
          new: true,
          runValidators: true,
        }
      );

    if (!expense) {
      throw httpError(
        404,
        "Expense not found or you do not own this record."
      );
    }

    res.json(expense);
  }
);

// =========================================
// 7. DELETE OWN EXPENSE
// =========================================

router.delete(
  "/expenses/:id",
  async (req, res) => {
    const id = validateId(
      req.params.id
    );

    const result = await Expense.deleteOne({
      _id: id,

      householdId:
        req.user.householdId,

      createdBy: req.user._id,
    });

    if (!result.deletedCount) {
      throw httpError(
        404,
        "Expense not found or you do not own this record."
      );
    }

    res.json({
      message: "Expense deleted.",
    });
  }
);

// =========================================
// 8. CREATE OR UPDATE MONTHLY BUDGET
// =========================================

router.put(
  "/budgets/:month",
  async (req, res) => {
    const month = validateMonth(
      req.params.month,
      req.household.startDate
    );

    const amountPaise = validateAmount(
      body(req).amountPaise,
      0
    );

    const filter = {
      householdId:
        req.user.householdId,
      month,
    };

    let budget;

    try {
      budget =
        await Budget.findOneAndUpdate(
          filter,

          {
            $set: {
              amountPaise,
            },
          },

          {
            new: true,
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        );
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }

      budget =
        await Budget.findOneAndUpdate(
          filter,

          {
            $set: {
              amountPaise,
            },
          },

          {
            new: true,
            runValidators: true,
          }
        );
    }

    res.json(budget);
  }
);

// =========================================
// 9. CREATE SHARED SAVINGS GOAL
// =========================================

router.post(
  "/goals",
  async (req, res) => {
    const values = body(req);

    const goal = await Goal.create({
      householdId:
        req.user.householdId,

      name: cleanText(
        values.name,
        100
      ),

      targetPaise: validateAmount(
        values.targetPaise
      ),

      savedPaise: 0,
    });

    res.status(201).json(goal);
  }
);

// =========================================
// 10. UPDATE SAVINGS GOAL
// =========================================

router.put(
  "/goals/:id",
  async (req, res) => {
    const id = validateId(
      req.params.id
    );

    const values = body(req);

    const updates = {};

    if (values.name !== undefined) {
      updates.name = cleanText(
        values.name,
        100
      );
    }

    if (values.targetPaise !== undefined) {
      updates.targetPaise =
        validateAmount(
          values.targetPaise
        );
    }

    if (values.savedPaise !== undefined) {
      updates.savedPaise =
        validateAmount(
          values.savedPaise,
          0
        );
    }

    if (!Object.keys(updates).length) {
      throw httpError(
        400,
        "No goal changes supplied."
      );
    }

    const goal =
      await Goal.findOneAndUpdate(
        {
          _id: id,

          householdId:
            req.user.householdId,
        },

        {
          $set: updates,
        },

        {
          new: true,
          runValidators: true,
        }
      );

    if (!goal) {
      throw httpError(
        404,
        "Savings goal not found."
      );
    }

    res.json(goal);
  }
);

// =========================================
// 11. DELETE SAVINGS GOAL
// =========================================

router.delete(
  "/goals/:id",
  async (req, res) => {
    const id = validateId(
      req.params.id
    );

    const result = await Goal.deleteOne({
      _id: id,

      householdId:
        req.user.householdId,
    });

    if (!result.deletedCount) {
      throw httpError(
        404,
        "Savings goal not found."
      );
    }

    res.json({
      message: "Savings goal deleted.",
    });
  }
);

// =========================================
// 12. UPDATE PERSONAL PROFILE
// =========================================

router.put(
  "/users/me",
  async (req, res) => {
    const values = body(req);

    const updates = {};

    if (values.name !== undefined) {
      updates.name = cleanText(
        values.name,
        50
      );
    }

    if (values.theme !== undefined) {
      if (
        !["light", "dark"].includes(
          values.theme
        )
      ) {
        throw httpError(
          400,
          "Invalid theme."
        );
      }

      updates.theme = values.theme;
    }

    if (!Object.keys(updates).length) {
      return res.json(
        publicUser(req.user)
      );
    }

    const user =
      await User.findByIdAndUpdate(
        req.user._id,

        {
          $set: updates,
        },

        {
          new: true,
          runValidators: true,
        }
      );

    res.json(
      publicUser(user)
    );
  }
);

export default router;
