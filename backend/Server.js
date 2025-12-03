require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// --- Multer Configuration ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage: storage });

// --- MongoDB Connection ---
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected successfully.");
    app.listen(PORT, () =>
      console.log(`Backend server is running on port ${PORT}`)
    );
  })
  .catch((err) => console.error("MongoDB connection error:", err));

// --- Order Schema and Model ---
const orderSchema = new mongoose.Schema({
  id: { type: String, unique: true, required: true }, // Changed to be unique and required
  studentId: { type: String, required: true },
  type: { type: String, enum: ["canteen", "store"], required: true },
  items: [String],
  amount: { type: Number, required: true },
  status: { type: String, default: "pending" },
  time: { type: Date, default: Date.now },
  pdfFile: { type: String },
});
const Order = mongoose.model("Order", orderSchema);

// --- 1. FUNCTION TO GENERATE A UNIQUE ORDER ID ---
const generateOrderID = () => {
  const date = new Date();
  // Format date as YYMMDD
  const datePart =
    date.getFullYear().toString().slice(-2) +
    ("0" + (date.getMonth() + 1)).slice(-2) +
    ("0" + date.getDate()).slice(-2);
  // Generate a 4-character random alphanumeric string
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();

  return `ORD-${datePart}-${randomPart}`;
};

// --- API Routes ---

// GET Route: Fetches all orders
app.get("/api/orders", async (req, res) => {
  try {
    const orders = await Order.find().sort({ time: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch orders" });
  }
});

// POST Route: Creates a new order
app.post("/api/orders", upload.single("pdfFile"), async (req, res) => {
  try {
    const { studentId, type, items, amount } = req.body;

    // --- 2. CALL THE FUNCTION TO CREATE THE ID ---
    const uniqueOrderID = generateOrderID();

    const newOrder = new Order({
      id: uniqueOrderID, // Use the newly generated unique ID
      studentId,
      type,
      items: JSON.parse(items),
      amount,
      pdfFile: req.file ? req.file.path : null,
    });

    await newOrder.save();
    res
      .status(201)
      .json({ message: "Order placed successfully!", order: newOrder });
  } catch (error) {
    console.error("Error creating order:", error);
    res.status(500).json({ message: "Failed to create order" });
  }
});
