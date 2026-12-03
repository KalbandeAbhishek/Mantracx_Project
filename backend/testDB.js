
const { connectDB, client } = require("./db");

async function testConnection() {

    const db = await connectDB();

    if (db) {
        console.log("Database Name:", db.databaseName);
    }

    await client.close();
    console.log("Connection Closed!");
}

testConnection();
