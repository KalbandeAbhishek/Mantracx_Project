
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

// Create page view event
let pageViewEvent = {
    visitorId: visitorId,
    eventType: "PAGE_VIEW",
    page: pageName,
    timestamp: new Date().toISOString()
};

// Display event
console.log("Page View Event:", pageViewEvent);


// Send event to backend API
fetch("http://localhost:5000/api/track", {

    method: "POST",

    headers: {
        "Content-Type": "application/json"
    },

    body: JSON.stringify(pageViewEvent)

})

// Get backend response
.then(response => response.json())

.then(data => {
    console.log("Backend Response:", data);
})

// Handle errors
.catch(error => {
    console.log("Error:", error);
});



//====================================================================================================


//=> Button Click Tracking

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
    fetch("http://localhost:5000/api/track", {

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
bookButton.addEventListener("click", function() {
    trackButtonClick("Book a Ride");
});

// Track Explore Services button
serviceButton.addEventListener("click", function() {
    trackButtonClick("Explore Services");
});

// Track Know More button
aboutButton.addEventListener("click", function() {
    trackButtonClick("Know More");
});
