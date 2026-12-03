
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { connectDB } = require("./db");

// Create Express application
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Store MongoDB collection
let eventsCollection;

// Home API
app.get("/", (req, res) => {
    res.send("Mantracx Backend is Running Successfully!");
});

// API to save visitor events
app.post("/api/track", async (req, res) => {

    try {
        // Get data from frontend
        const { visitorId, eventType, page, timestamp, buttonName } = req.body;

        // Check required data
        if (!visitorId || !eventType || !page || !timestamp) {
            return res.status(400).json({
                success: false,
                message: "Required data is missing"
            });
        }

        // Convert timestamp into Date
        const eventTime = new Date(timestamp);

        if (isNaN(eventTime.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid timestamp"
            });
        }

        // Save event in MongoDB
        const result = await eventsCollection.insertOne({
            visitorId: visitorId,
            eventType: eventType,
            page: page,
            timestamp: eventTime,
            buttonName: buttonName
        });

        // Send response
        res.status(201).json({
            success: true,
            message: "Event saved successfully!",
            eventId: result.insertedId
        });

    } catch (error) {
        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to save event"
        });
    }
});

// Connect database and start server
async function startServer() {

    try {
        const db = await connectDB();

        if (!db) {
            throw new Error("Database connection failed");
        }

        // Select collection
        eventsCollection = db.collection("analytics_events");

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.log("Server failed to start:", error.message);
    }
}

startServer();
