
const { MongoClient } = require("mongodb");
require("dotenv").config();

// Get MongoDB connection string from .env
const url = process.env.MONGODB_URI;

// Create MongoDB client
const client = new MongoClient(url);

// Connect to MongoDB
async function connectDB() {
    try {
        await client.connect();

        console.log("MongoDB Connected Successfully!");

        return client.db("mantracx_analytics");

    } catch (error) {
        console.log("MongoDB Connection Failed!");
        console.log(error);
    }
}

// Export function and client
module.exports = { connectDB, client };
