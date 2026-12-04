const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
require("dotenv").config();

const { connectDB } = require("./db");

// Create Express application
const app = express();

// Create HTTP server
const server = http.createServer(app);

// Connect Socket.IO with server
const io = new Server(server, {
    cors: {
        origin: "*"
    }
});


// Check admin connection
io.on("connection", (socket) => {

    console.log("Admin connected:", socket.id);

    // Check when admin disconnects
    socket.on("disconnect", () => {
        console.log("Admin disconnected:", socket.id);
    });

});

// Middleware
app.use(cors());
app.use(express.json());

// Store MongoDB collection
let eventsCollection;

// Store unique visitors
let visitorsCollection;


// Get visitor location using IP address
async function getVisitorLocation(ipAddress) {

    // Remove IPv6 prefix if available
    let cleanIp = ipAddress.replace("::ffff:", "");

    // Localhost does not have public location
    if (cleanIp === "::1" || cleanIp === "127.0.0.1") {
        return {
            area: "Unknown",
            city: "Unknown",
            state: "Unknown"
        };
    }

    try {

        // Get location from IP address
        const response = await fetch(
            `https://ipapi.co/${cleanIp}/json/`
        );

        const locationData = await response.json();

        // Check API error
        if (!response.ok || locationData.error) {
            throw new Error("Location not found");
        }

        // Return required location details
        return {
            area: "Unknown",
            city: locationData.city || "Unknown",
            state: locationData.region || "Unknown"
        };

    } catch (error) {

        console.log("Location lookup failed:", error.message);

        return {
            area: "Unknown",
            city: "Unknown",
            state: "Unknown"
        };
    }
}


// Home API
app.get("/", (req, res) => {
    res.send("Mantracx Backend is Running Successfully!");
});

// API to save visitor events
app.post("/api/track", async (req, res) => {

    try {
        // Get data from frontend
        const {
            visitorId,
            eventType,
            page,
            timestamp,
            buttonName,
            area,
            city,
            state,
            latitude,
            longitude
        } = req.body;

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


        // Check only first-time page visitors
        if (eventType === "PAGE_VIEW") {

            // Check whether visitor already exists
            const existingVisitor = await visitorsCollection.findOne({
                visitorId: visitorId
            });


            // Save only if visitor is new
            if (!existingVisitor) {

                // Get visitor IP address
                let ipAddress = req.headers["x-forwarded-for"];

                if (ipAddress) {
                    ipAddress = ipAddress.split(",")[0].trim();
                } else {
                    ipAddress = req.socket.remoteAddress;
                }

                // Get visitor location
                let location;

                // Check whether GPS location is available
                if (
                    area && area !== "Unknown" &&
                    city && city !== "Unknown" &&
                    state && state !== "Unknown"
                ) {
                    // Use GPS location
                    location = {
                        area: area,
                        city: city,
                        state: state
                    };

                    console.log("GPS Location Used:", location);

                } else {
                    // Use IP location if GPS is unavailable
                    location = await getVisitorLocation(ipAddress);

                    console.log("IP Location Used:", location);
                }

                // Save new visitor in MongoDB
                await visitorsCollection.insertOne({
                    visitorId: visitorId,
                    area: location.area,
                    city: location.city,
                    state: location.state,

                    // Save GPS coordinates
                    latitude: latitude,
                    longitude: longitude,

                    firstVisit: eventTime
                });

                // Send notification to Admin Dashboard
                io.emit("newVisitor", {
                    area: location.area,
                    city: location.city,
                    state: location.state,
                    timestamp: eventTime
                });

                console.log("New Visitor Saved:", visitorId);
            }

            // Update existing visitor if old location is Unknown
            else if (
                existingVisitor.area === "Unknown" &&
                area && area !== "Unknown" &&
                city && city !== "Unknown" &&
                state && state !== "Unknown"
            ) {

                await visitorsCollection.updateOne(
                    { visitorId: visitorId },
                    {
                        $set: {
                            area: area,
                            city: city,
                            state: state,

                            // Update GPS coordinates
                            latitude: latitude,
                            longitude: longitude
                        }
                    }
                );

                console.log("Visitor Location Updated:", visitorId);
            }

        }


        // Save event in MongoDB
        const result = await eventsCollection.insertOne({
            visitorId: visitorId,
            eventType: eventType,
            page: page,
            timestamp: eventTime,
            buttonName: buttonName
        });

        // Notify Admin Dashboard to refresh analytics
        io.emit("analyticsUpdated");

        console.log("Analytics Update Sent!");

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



// API to get daily traffic summary
app.get("/api/analytics/summary", async (req, res) => {

    try {

        // Get current time
        const now = new Date();

        // Convert current time to Indian time
        const indiaTime = new Date(
            now.getTime() + (5.5 * 60 * 60 * 1000)
        );

        // Get today's date in India
        const year = indiaTime.getUTCFullYear();
        const month = indiaTime.getUTCMonth();
        const day = indiaTime.getUTCDate();

        // Create today's start and end time
        const startOfDay = new Date(
            Date.UTC(year, month, day) - (5.5 * 60 * 60 * 1000)
        );

        const endOfDay = new Date(
            startOfDay.getTime() + (24 * 60 * 60 * 1000)
        );

        // Count all unique visitors
        const totalVisitors = await visitorsCollection.countDocuments();

        // Count today's unique visitors
        const todayVisitors = await visitorsCollection.countDocuments({
            firstVisit: {
                $gte: startOfDay,
                $lt: endOfDay
            }
        });

        // Count all page views
        const totalPageViews = await eventsCollection.countDocuments({
            eventType: "PAGE_VIEW"
        });

        // Count all button clicks
        const totalClicks = await eventsCollection.countDocuments({
            eventType: "CLICK"
        });

        // Send summary
        res.json({
            success: true,
            totalVisitors: totalVisitors,
            todayVisitors: todayVisitors,
            totalPageViews: totalPageViews,
            totalClicks: totalClicks
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to get analytics summary"
        });
    }
});



// API to get today's hourly traffic
app.get("/api/analytics/hourly", async (req, res) => {

    try {

        // Get current Indian date
        const now = new Date();

        const indiaTime = new Date(
            now.getTime() + (5.5 * 60 * 60 * 1000)
        );

        const year = indiaTime.getUTCFullYear();
        const month = indiaTime.getUTCMonth();
        const day = indiaTime.getUTCDate();

        // Calculate today's start and end time in UTC
        const startOfDay = new Date(
            Date.UTC(year, month, day) - (5.5 * 60 * 60 * 1000)
        );

        const endOfDay = new Date(
            startOfDay.getTime() + (24 * 60 * 60 * 1000)
        );

        // Get hourly traffic from MongoDB
        const hourlyResults = await eventsCollection.aggregate([

            // Get only today's events
            {
                $match: {
                    timestamp: {
                        $gte: startOfDay,
                        $lt: endOfDay
                    }
                }
            },

            // Group events by hour
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%H",
                            date: "$timestamp",
                            timezone: "Asia/Kolkata"
                        }
                    },

                    // Count page views
                    pageViews: {
                        $sum: {
                            $cond: [
                                { $eq: ["$eventType", "PAGE_VIEW"] },
                                1,
                                0
                            ]
                        }
                    },

                    // Count button clicks
                    clicks: {
                        $sum: {
                            $cond: [
                                { $eq: ["$eventType", "CLICK"] },
                                1,
                                0
                            ]
                        }
                    },

                    // Find unique visitors in each hour
                    visitors: {
                        $addToSet: "$visitorId"
                    }
                }
            }

        ]).toArray();

        // Create 24 hours with zero values
        const hourlyData = [];

        for (let hour = 0; hour < 24; hour++) {

            const hourString = String(hour).padStart(2, "0");

            // Find data for this hour
            const foundData = hourlyResults.find(
                item => item._id === hourString
            );

            hourlyData.push({
                hour: hourString,
                pageViews: foundData ? foundData.pageViews : 0,
                clicks: foundData ? foundData.clicks : 0,
                uniqueVisitors: foundData ? foundData.visitors.length : 0
            });
        }


        // Get all page view counts
        const pageViewCounts = hourlyData.map(
            item => item.pageViews
        );

        // Find highest and lowest page views
        const highestViews = Math.max(...pageViewCounts);
        const lowestViews = Math.min(...pageViewCounts);

        // Find hours with highest traffic
        const highestTrafficHours = hourlyData.filter(
            item => item.pageViews === highestViews
        );

        // Find hours with lowest traffic
        const lowestTrafficHours = hourlyData.filter(
            item => item.pageViews === lowestViews
        );


        // Send hourly report
        res.json({
            success: true,
            hourlyData: hourlyData,
            highestTraffic: {
                pageViews: highestViews,
                hours: highestTrafficHours
            },
            lowestTraffic: {
                pageViews: lowestViews,
                hours: lowestTrafficHours
            }
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to get hourly traffic"
        });
    }
});



// API to get location-wise visitors
app.get("/api/analytics/location", async (req, res) => {

    try {

        // Get area-wise visitors
        const areaWise = await visitorsCollection.aggregate([
            {
                $group: {
                    _id: "$area",
                    totalVisitors: { $sum: 1 }
                }
            },
            {
                $sort: { totalVisitors: -1 }
            }
        ]).toArray();

        // Get city-wise visitors
        const cityWise = await visitorsCollection.aggregate([
            {
                $group: {
                    _id: "$city",
                    totalVisitors: { $sum: 1 }
                }
            },
            {
                $sort: { totalVisitors: -1 }
            }
        ]).toArray();

        // Get state-wise visitors
        const stateWise = await visitorsCollection.aggregate([
            {
                $group: {
                    _id: "$state",
                    totalVisitors: { $sum: 1 }
                }
            },
            {
                $sort: { totalVisitors: -1 }
            }
        ]).toArray();

        // Send location report
        res.json({
            success: true,
            areaWise: areaWise,
            cityWise: cityWise,
            stateWise: stateWise
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to get location analytics"
        });
    }
});



// API to get visitor data for map
app.get("/api/analytics/map", async (req, res) => {

    try {

        // Get visitors who have valid GPS coordinates
        const mapData = await visitorsCollection.aggregate([

            // Ignore visitors without valid coordinates
            {
                $match: {
                    latitude: { $type: "number" },
                    longitude: { $type: "number" }
                }
            },

            // Round coordinates to approximately 100 meters
            {
                $addFields: {
                    mapLatitude: { $round: ["$latitude", 3] },
                    mapLongitude: { $round: ["$longitude", 3] }
                }
            },

            // Group visitors at nearby map locations
            {
                $group: {
                    _id: {
                        latitude: "$mapLatitude",
                        longitude: "$mapLongitude",
                        area: "$area",
                        city: "$city",
                        state: "$state"
                    },
                    totalVisitors: { $sum: 1 }
                }
            },

            // Prepare final response
            {
                $project: {
                    _id: 0,
                    latitude: "$_id.latitude",
                    longitude: "$_id.longitude",
                    area: "$_id.area",
                    city: "$_id.city",
                    state: "$_id.state",
                    totalVisitors: 1
                }
            }

        ]).toArray();

        // Send map data
        res.json({
            success: true,
            mapData: mapData
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to get visitor map data"
        });
    }
});




// API to get date-wise traffic
app.get("/api/analytics/date-range", async (req, res) => {

    try {

        // Get dates from URL
        const { startDate, endDate } = req.query;

        // Get quick date filter
        const range = req.query.range;

        // Get current Indian date
        const now = new Date();

        const indiaTime = new Date(
            now.getTime() + (5.5 * 60 * 60 * 1000)
        );

        const today = new Date(Date.UTC(
            indiaTime.getUTCFullYear(),
            indiaTime.getUTCMonth(),
            indiaTime.getUTCDate()
        ));

        // Set dates according to selected filter
        if (range) {

            if (range === "today") {
                startDate = today.toISOString().slice(0, 10);
                endDate = startDate;
            }

            else if (range === "yesterday") {
                const yesterday = new Date(today);
                yesterday.setUTCDate(yesterday.getUTCDate() - 1);

                startDate = yesterday.toISOString().slice(0, 10);
                endDate = startDate;
            }

            else if (range === "last7days") {
                const last7Days = new Date(today);
                last7Days.setUTCDate(last7Days.getUTCDate() - 6);

                startDate = last7Days.toISOString().slice(0, 10);
                endDate = today.toISOString().slice(0, 10);
            }

            else if (range === "last30days") {
                const last30Days = new Date(today);
                last30Days.setUTCDate(last30Days.getUTCDate() - 29);

                startDate = last30Days.toISOString().slice(0, 10);
                endDate = today.toISOString().slice(0, 10);
            }

            else {
                return res.status(400).json({
                    success: false,
                    message: "Invalid date filter"
                });
            }
        }

        // Check required dates
        if (!startDate || !endDate) {
            return res.status(400).json({
                success: false,
                message: "Please provide startDate and endDate"
            });
        }

        // Check date format
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        if (!datePattern.test(startDate) || !datePattern.test(endDate)) {
            return res.status(400).json({
                success: false,
                message: "Date format must be YYYY-MM-DD"
            });
        }

        // Convert dates into UTC using Indian time
        const start = new Date(startDate + "T00:00:00+05:30");

        const end = new Date(endDate + "T00:00:00+05:30");

        // Check valid dates
        // Check valid dates
        const validStartDate =
            !isNaN(Date.parse(startDate + "T00:00:00Z")) &&
            new Date(startDate + "T00:00:00Z").toISOString().slice(0, 10) === startDate;

        const validEndDate =
            !isNaN(Date.parse(endDate + "T00:00:00Z")) &&
            new Date(endDate + "T00:00:00Z").toISOString().slice(0, 10) === endDate;

        if (!validStartDate || !validEndDate || start > end) {
            return res.status(400).json({
                success: false,
                message: "Invalid date range"
            });
        }

        // Include the complete end date
        const endExclusive = new Date(
            end.getTime() + (24 * 60 * 60 * 1000)
        );

        // Count unique visitors in selected dates
        const totalVisitors = await visitorsCollection.countDocuments({
            firstVisit: {
                $gte: start,
                $lt: endExclusive
            }
        });

        // Count page views
        const totalPageViews = await eventsCollection.countDocuments({
            eventType: "PAGE_VIEW",
            timestamp: {
                $gte: start,
                $lt: endExclusive
            }
        });

        // Count button clicks
        const totalClicks = await eventsCollection.countDocuments({
            eventType: "CLICK",
            timestamp: {
                $gte: start,
                $lt: endExclusive
            }
        });

        // Send traffic report
        res.json({
            success: true,
            startDate: startDate,
            endDate: endDate,
            totalVisitors: totalVisitors,
            totalPageViews: totalPageViews,
            totalClicks: totalClicks
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to get date-wise traffic"
        });
    }
});


// API to get daily traffic
app.get("/api/analytics/daily", async (req, res) => {

    try {

        // Get dates from URL
        let { startDate, endDate } = req.query;

        // Get quick date filter
        const range = req.query.range;

        // Get current Indian date
        const now = new Date();

        const indiaTime = new Date(
            now.getTime() + (5.5 * 60 * 60 * 1000)
        );

        const today = new Date(Date.UTC(
            indiaTime.getUTCFullYear(),
            indiaTime.getUTCMonth(),
            indiaTime.getUTCDate()
        ));

        // Set dates according to selected filter
        if (range) {

            if (range === "today") {
                startDate = today.toISOString().slice(0, 10);
                endDate = startDate;
            }

            else if (range === "yesterday") {
                const yesterday = new Date(today);
                yesterday.setUTCDate(yesterday.getUTCDate() - 1);

                startDate = yesterday.toISOString().slice(0, 10);
                endDate = startDate;
            }

            else if (range === "last7days") {
                const last7Days = new Date(today);
                last7Days.setUTCDate(last7Days.getUTCDate() - 6);

                startDate = last7Days.toISOString().slice(0, 10);
                endDate = today.toISOString().slice(0, 10);
            }

            else if (range === "last30days") {
                const last30Days = new Date(today);
                last30Days.setUTCDate(last30Days.getUTCDate() - 29);

                startDate = last30Days.toISOString().slice(0, 10);
                endDate = today.toISOString().slice(0, 10);
            }

            else {
                return res.status(400).json({
                    success: false,
                    message: "Invalid date filter"
                });
            }
        }

        // Check required dates
        if (!startDate || !endDate) {
            return res.status(400).json({
                success: false,
                message: "Please provide startDate and endDate"
            });
        }

        // Check date format
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        const validStartDate =
            datePattern.test(startDate) &&
            new Date(startDate + "T00:00:00Z").toISOString().slice(0, 10) === startDate;

        const validEndDate =
            datePattern.test(endDate) &&
            new Date(endDate + "T00:00:00Z").toISOString().slice(0, 10) === endDate;

        if (!validStartDate || !validEndDate || startDate > endDate) {
            return res.status(400).json({
                success: false,
                message: "Invalid date range"
            });
        }

        // Convert Indian date range into UTC
        const start = new Date(startDate + "T00:00:00+05:30");
        const end = new Date(endDate + "T00:00:00+05:30");

        // Include the complete end date
        const endExclusive = new Date(
            end.getTime() + (24 * 60 * 60 * 1000)
        );

        // Get daily traffic from MongoDB
        const dailyResults = await eventsCollection.aggregate([
            {
                $match: {
                    timestamp: {
                        $gte: start,
                        $lt: endExclusive
                    }
                }
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$timestamp",
                            timezone: "Asia/Kolkata"
                        }
                    },

                    pageViews: {
                        $sum: {
                            $cond: [
                                { $eq: ["$eventType", "PAGE_VIEW"] },
                                1,
                                0
                            ]
                        }
                    },

                    clicks: {
                        $sum: {
                            $cond: [
                                { $eq: ["$eventType", "CLICK"] },
                                1,
                                0
                            ]
                        }
                    },

                    visitors: {
                        $addToSet: "$visitorId"
                    }
                }
            }
        ]).toArray();

        // Prepare daily data
        const dailyData = [];

        let currentDate = new Date(startDate + "T00:00:00Z");
        const lastDate = new Date(endDate + "T00:00:00Z");

        // Add every date, including dates with zero traffic
        while (currentDate <= lastDate) {

            const dateString = currentDate.toISOString().slice(0, 10);

            const foundData = dailyResults.find(
                item => item._id === dateString
            );

            dailyData.push({
                date: dateString,
                pageViews: foundData ? foundData.pageViews : 0,
                clicks: foundData ? foundData.clicks : 0,
                uniqueVisitors: foundData ? foundData.visitors.length : 0
            });

            // Move to the next date
            currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }

        // Send daily traffic report
        res.json({
            success: true,
            startDate: startDate,
            endDate: endDate,
            dailyData: dailyData
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to get daily traffic"
        });
    }
});



// API to get date and time wise traffic
app.get("/api/analytics/date-time", async (req, res) => {


    try {

        // Get date and time from URL
        const { startDate, startTime, endDate, endTime } = req.query;

        // Check required values
        if (!startDate || !startTime || !endDate || !endTime) {
            return res.status(400).json({
                success: false,
                message: "Please provide all date and time values"
            });
        }

        // Check date format
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        // Check time format (HH:mm)
        const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

        // Validate dates
        const validStartDate =
            datePattern.test(startDate) &&
            !isNaN(Date.parse(startDate + "T00:00:00Z")) &&
            new Date(startDate + "T00:00:00Z").toISOString().slice(0, 10) === startDate;

        const validEndDate =
            datePattern.test(endDate) &&
            !isNaN(Date.parse(endDate + "T00:00:00Z")) &&
            new Date(endDate + "T00:00:00Z").toISOString().slice(0, 10) === endDate;

        // Validate times
        const validStartTime = timePattern.test(startTime);
        const validEndTime = timePattern.test(endTime);

        if (!validStartDate || !validEndDate ||
            !validStartTime || !validEndTime) {

            return res.status(400).json({
                success: false,
                message: "Invalid date or time format"
            });
        }

        // Convert Indian date and time into UTC
        const start = new Date(
            `${startDate}T${startTime}:00+05:30`
        );

        const end = new Date(
            `${endDate}T${endTime}:00+05:30`
        );

        // Check date and time range
        if (start > end) {
            return res.status(400).json({
                success: false,
                message: "Start date and time cannot be after end date and time"
            });
        }

        // Count new visitors
        const totalVisitors = await visitorsCollection.countDocuments({
            firstVisit: {
                $gte: start,
                $lte: end
            }
        });

        // Count page views
        const totalPageViews = await eventsCollection.countDocuments({
            eventType: "PAGE_VIEW",
            timestamp: {
                $gte: start,
                $lte: end
            }
        });

        // Count clicks
        const totalClicks = await eventsCollection.countDocuments({
            eventType: "CLICK",
            timestamp: {
                $gte: start,
                $lte: end
            }
        });



        // Get hourly traffic from MongoDB
        const hourlyResults = await eventsCollection.aggregate([
            {
                $match: {
                    timestamp: {
                        $gte: start,
                        $lte: end
                    }
                }
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%Y-%m-%d %H",
                            date: "$timestamp",
                            timezone: "Asia/Kolkata"
                        }
                    },

                    pageViews: {
                        $sum: {
                            $cond: [
                                { $eq: ["$eventType", "PAGE_VIEW"] },
                                1,
                                0
                            ]
                        }
                    },

                    clicks: {
                        $sum: {
                            $cond: [
                                { $eq: ["$eventType", "CLICK"] },
                                1,
                                0
                            ]
                        }
                    },

                    visitors: {
                        $addToSet: "$visitorId"
                    }
                }
            },
            {
                $sort: {
                    _id: 1
                }
            }
        ]).toArray();



        // Find highest and lowest page views
        const pageViewCounts = hourlyResults.map(item => item.pageViews);

        const highestViews = pageViewCounts.length > 0
            ? Math.max(...pageViewCounts)
            : 0;

        const lowestViews = pageViewCounts.length > 0
            ? Math.min(...pageViewCounts)
            : 0;

        // Find hours with highest traffic
        const highestTraffic = hourlyResults.filter(
            item => item.pageViews === highestViews
        );

        // Find hours with lowest traffic
        const lowestTraffic = hourlyResults.filter(
            item => item.pageViews === lowestViews
        );

        // Prepare hourly report
        const hourlyData = hourlyResults.map(item => ({
            hour: item._id,
            pageViews: item.pageViews,
            clicks: item.clicks,
            uniqueVisitors: item.visitors.length
        }));



        // Send traffic report

        res.json({
            success: true,
            startDate: startDate,
            startTime: startTime,
            endDate: endDate,
            endTime: endTime,

            totalVisitors: totalVisitors,
            totalPageViews: totalPageViews,
            totalClicks: totalClicks,

            hourlyData: hourlyData,

            highestTraffic: {
                pageViews: highestViews,
                hours: highestTraffic
            },

            lowestTraffic: {
                pageViews: lowestViews,
                hours: lowestTraffic
            }
        });


    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: "Failed to get date and time wise traffic"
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

        // Select visitors collection
        visitorsCollection = db.collection("visitors");

        const PORT = process.env.PORT || 5000;

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.log("Server failed to start:", error.message);
    }
}

startServer();
