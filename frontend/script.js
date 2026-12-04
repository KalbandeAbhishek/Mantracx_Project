
// Check JavaScript connection
console.log("Mantracx Website JavaScript Connected Successfully!");


// Get existing visitor ID
let visitorId = localStorage.getItem("visitorId");

// Create new visitor ID if not available
if (visitorId === null) {
    visitorId = "visitor_" + Date.now();

    localStorage.setItem("visitorId", visitorId);
}

// Display visitor ID
console.log("Visitor ID:", visitorId);


// Get current page name
let pageName = window.location.pathname;


// ============================================
// GPS LOCATION TRACKING
// ============================================

// Get visitor GPS location
function getVisitorLocation() {

    // Check whether browser supports GPS location
    if (navigator.geolocation) {

        navigator.geolocation.getCurrentPosition(

            // If visitor allows location
            function (position) {

                const latitude = position.coords.latitude;
                const longitude = position.coords.longitude;

                console.log("GPS Accuracy:", position.coords.accuracy, "meters");

                console.log("Latitude:", latitude);
                console.log("Longitude:", longitude);

                // Convert GPS coordinates into location details
                sendPageView(latitude, longitude);
            },

            // If visitor denies location or GPS fails
            function (error) {

                console.log("GPS Location Unavailable:", error.message);

                // Send page view without GPS location
                sendPageView();
            },

            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );

    } else {

        console.log("GPS Location is not supported");

        // Send page view without GPS location
        sendPageView();
    }
}


// ============================================
// CONVERT GPS INTO AREA, CITY AND STATE
// ============================================

function sendPageView(latitude = null, longitude = null) {

    // Default location
    let locationData = {
        area: "Unknown",
        city: "Unknown",
        state: "Unknown",
        latitude: latitude,
        longitude: longitude
    };

    // Check whether GPS coordinates are available
    if (latitude !== null && longitude !== null) {

        // Convert coordinates into location details
        fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
        )

            .then(response => {

                if (!response.ok) {
                    throw new Error("Location API request failed");
                }

                return response.json();
            })

            .then(location => {

                locationData.area = location.locality || "Unknown";
                locationData.city = location.city || "Unknown";
                locationData.state = location.principalSubdivision || "Unknown";

                console.log("Visitor Location:", locationData);

                // Send location to backend
                sendLocationEvent(locationData);
            })

            .catch(error => {

                console.log("Location Conversion Error:", error);

                // Send page view even if location conversion fails
                sendLocationEvent(locationData);
            });

    } else {

        // GPS unavailable, send unknown location
        sendLocationEvent(locationData);
    }
}


// ============================================
// SEND PAGE VIEW EVENT TO BACKEND
// ============================================

function sendLocationEvent(locationData) {

    // Create page view event
    let pageViewEvent = {
        visitorId: visitorId,
        eventType: "PAGE_VIEW",
        page: pageName,
        timestamp: new Date().toISOString(),

        area: locationData.area,
        city: locationData.city,
        state: locationData.state,

        // GPS coordinates for map
        latitude: locationData.latitude,
        longitude: locationData.longitude
    };

    console.log("Page View Event:", pageViewEvent);

    // Send event to backend API
    fetch("https://mantracx-project.onrender.com/api/track", {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify(pageViewEvent)

    })

        .then(response => response.json())

        .then(data => {
            console.log("Backend Response:", data);
        })

        .catch(error => {
            console.log("Error:", error);
        });
}


// Start GPS location tracking
getVisitorLocation();


// ============================================
// BUTTON CLICK TRACKING
// ============================================

// Get all three buttons
const bookButton = document.getElementById("bookButton");
const serviceButton = document.getElementById("serviceButton");
const aboutButton = document.getElementById("aboutButton");


// Function to track button clicks
function trackButtonClick(buttonName) {

    // Create click event
    let clickEvent = {
        visitorId: visitorId,
        eventType: "CLICK",
        page: pageName,
        timestamp: new Date().toISOString(),
        buttonName: buttonName
    };

    // Send click event to backend
    fetch("https://mantracx-project.onrender.com/api/track", {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify(clickEvent)

    })

        .then(response => response.json())

        .then(data => {
            console.log("Button Click Response:", data);
        })

        .catch(error => {
            console.log("Click Tracking Error:", error);
        });
}


// Track Book a Ride button
bookButton.addEventListener("click", function () {
    trackButtonClick("Book a Ride");
});


// Track Explore Services button
serviceButton.addEventListener("click", function () {
    trackButtonClick("Explore Services");
});


// Track Know More button
aboutButton.addEventListener("click", function () {
    trackButtonClick("Know More");
});
