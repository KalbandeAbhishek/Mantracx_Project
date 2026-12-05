
// ==========================================
// 1. CONNECT ADMIN DASHBOARD WITH BACKEND
// ==========================================

const socket = io("https://mantracx-project.onrender.com");

// Store chart objects
let hourlyChart;
let dailyChart;
let locationChart;

// Store map and marker layer
let visitorMap;
let visitorMarkerLayer;


// Check Socket.IO connection
socket.on("connect", () => {
    console.log("Connected to server:", socket.id);
});

socket.on("disconnect", () => {
    console.log("Disconnected from server");
});

console.log("Admin Dashboard JavaScript Connected!");


// ==========================================
// 2. SOCKET.IO EVENTS
// ==========================================

// New visitor notification
socket.on("newVisitor", (visitor) => {

    console.log("New Visitor Notification:", visitor);

    showNotification(visitor);

});


// Refresh all dashboard data when analytics update
socket.on("analyticsUpdated", () => {

    console.log("Analytics Update Received!");

    loadSummary();
    loadHourly();
    loadDaily();
    loadLocation();
    loadVisitorMap();

});


// ==========================================
// 3. SUMMARY ANALYTICS
// ==========================================

function loadSummary() {

    fetch("https://mantracx-project.onrender.com/api/analytics/summary")

        .then(response => response.json())

        .then(data => {

            console.log("Summary Data:", data);

            document.getElementById("totalVisitors").innerText =
                data.totalVisitors;

            document.getElementById("totalPageViews").innerText =
                data.totalPageViews;

            document.getElementById("totalClicks").innerText =
                data.totalClicks;

        })

        .catch(error => {
            console.log("Error getting summary:", error);
        });
}


// ==========================================
// 4. HOURLY TRAFFIC CHART
// ==========================================

function loadHourly() {

    fetch("https://mantracx-project.onrender.com/api/analytics/hourly")

        .then(response => response.json())

        .then(data => {

            console.log("Hourly Data:", data);

            const ctx = document.getElementById("hourlyChart");

            // Create chart only once
            if (!hourlyChart) {

                hourlyChart = new Chart(ctx, {

                    type: "line",

                    data: {
                        labels: [],

                        datasets: [{
                            label: "Page Views",
                            data: [],
                            borderColor: "blue",
                            backgroundColor: "lightblue",
                            tension: 0.3
                        }]
                    },

                    options: {
                        responsive: true,

                        plugins: {
                            legend: {
                                labels: {
                                    color: "#e2e8f0"
                                }
                            }
                        },

                        scales: {
                            x: {
                                ticks: {
                                    color: "#94a3b8"
                                },
                                grid: {
                                    color: "rgba(148, 163, 184, 0.1)"
                                }
                            },

                            y: {
                                beginAtZero: true,

                                ticks: {
                                    color: "#94a3b8"
                                },
                                grid: {
                                    color: "rgba(148, 163, 184, 0.1)"
                                }
                            }
                        }
                    }

                });
            }

            // Update chart labels
            hourlyChart.data.labels =
                data.hourlyData.map(item => item.hour + ":00");

            // Update chart values
            hourlyChart.data.datasets[0].data =
                data.hourlyData.map(item => item.pageViews);

            hourlyChart.update();


            // Find highest and lowest traffic
            const maxPageViews = Math.max(
                ...data.hourlyData.map(item => item.pageViews)
            );

            const minPageViews = Math.min(
                ...data.hourlyData.map(item => item.pageViews)
            );


            // Find peak traffic hours
            const peakHours = data.hourlyData.filter(
                item => item.pageViews === maxPageViews
            );


            // Find lowest traffic hours
            const lowestHours = data.hourlyData.filter(
                item => item.pageViews === minPageViews
            );


            // Display Peak Traffic
            document.getElementById("peakViews").innerText =
                maxPageViews;

            document.getElementById("peakHours").innerText =
                peakHours.map(item => item.hour + ":00").join(", ");


            // Display Lowest Traffic
            document.getElementById("lowestViews").innerText =
                minPageViews;

            document.getElementById("lowestHours").innerText =
                lowestHours.map(item => item.hour + ":00").join(", ");

        })

        .catch(error => {
            console.log("Hourly Traffic Error:", error);
        });
}


// ==========================================
// 5. DAILY TRAFFIC CHART
// ==========================================

function loadDaily() {

    fetch("https://mantracx-project.onrender.com/api/analytics/daily?range=last7days")

        .then(response => response.json())

        .then(data => {

            console.log("Daily Traffic Data:", data);

            const ctx = document.getElementById("dailyChart");

            // Create chart only once
            if (!dailyChart) {

                dailyChart = new Chart(ctx, {

                    type: "bar",

                    data: {
                        labels: [],

                        datasets: [

                            {
                                label: "Page Views",
                                data: [],
                                backgroundColor: "blue"
                            },

                            {
                                label: "Clicks",
                                data: [],
                                backgroundColor: "orange"
                            }

                        ]
                    },

                    options: {
                        responsive: true,

                        plugins: {
                            legend: {
                                labels: {
                                    color: "#e2e8f0"
                                }
                            }
                        },

                        scales: {
                            x: {
                                ticks: {
                                    color: "#94a3b8"
                                },
                                grid: {
                                    color: "rgba(148, 163, 184, 0.1)"
                                }
                            },

                            y: {
                                beginAtZero: true,

                                ticks: {
                                    color: "#94a3b8"
                                },
                                grid: {
                                    color: "rgba(148, 163, 184, 0.1)"
                                }
                            }
                        }
                    }

                });
            }


            // Update chart labels
            dailyChart.data.labels =
                data.dailyData.map(item => item.date);


            // Update Page Views
            dailyChart.data.datasets[0].data =
                data.dailyData.map(item => item.pageViews);


            // Update Clicks
            dailyChart.data.datasets[1].data =
                data.dailyData.map(item => item.clicks);


            // Refresh chart
            dailyChart.update();

        })

        .catch(error => {
            console.log("Daily Traffic Error:", error);
        });
}


// ==========================================
// 6. LOCATION ANALYTICS CHART
// ==========================================

function loadLocation() {

    fetch("https://mantracx-project.onrender.com/api/analytics/location")

        .then(response => response.json())

        .then(data => {

            console.log("Location Data:", data);

            const locationType =
                document.getElementById("locationType");

            const ctx =
                document.getElementById("locationChart");


            // Function to display selected location chart
            function showLocationChart(type) {

                let locationData;

                if (type === "area") {

                    locationData = data.areaWise;

                }
                else if (type === "city") {

                    locationData = data.cityWise;

                }
                else {

                    locationData = data.stateWise;

                }


                // Create chart only once
                if (!locationChart) {

                    locationChart = new Chart(ctx, {

                        type: "bar",

                        data: {
                            labels: [],

                            datasets: [{
                                label: "Total Visitors",
                                data: [],
                                backgroundColor: "green"
                            }]
                        },

                        options: {
                            responsive: true,

                            plugins: {
                                legend: {
                                    labels: {
                                        color: "#e2e8f0"
                                    }
                                }
                            },

                            scales: {
                                x: {
                                    ticks: {
                                        color: "#94a3b8"
                                    },
                                    grid: {
                                        color: "rgba(148, 163, 184, 0.1)"
                                    }
                                },

                                y: {
                                    beginAtZero: true,

                                    ticks: {
                                        color: "#94a3b8"
                                    },
                                    grid: {
                                        color: "rgba(148, 163, 184, 0.1)"
                                    }
                                }
                            }
                        }

                    });
                }


                // Update chart data
                locationChart.data.labels =
                    locationData.map(item => item._id);

                locationChart.data.datasets[0].data =
                    locationData.map(item => item.totalVisitors);

                locationChart.update();

            }


            // Display selected location chart
            showLocationChart(locationType.value);


            // Add dropdown event only once
            if (!locationType.dataset.listenerAdded) {

                locationType.addEventListener("change", function () {

                    showLocationChart(this.value);

                });

                locationType.dataset.listenerAdded = "true";

            }

        })

        .catch(error => {
            console.log("Location Chart Error:", error);
        });
}


// ==========================================
// 7. NEW VISITOR NOTIFICATION
// ==========================================

function showNotification(visitor) {

    // Get notification container
    const container =
        document.getElementById("notificationContainer");


    // Create notification box
    const notification = document.createElement("div");

    notification.className = "notification";


    // Create heading
    const heading = document.createElement("h3");

    heading.innerText = "New Visitor!";


    // Create visitor message
    const message = document.createElement("p");

    message.innerText =
        "Location: " +
        visitor.area + ", " +
        visitor.city + ", " +
        visitor.state;


    // Create red progress bar
    const progress = document.createElement("div");

    progress.className = "notification-progress";


    // Add elements to notification
    notification.appendChild(heading);
    notification.appendChild(message);
    notification.appendChild(progress);


    // Show notification
    container.appendChild(notification);


    // Remove notification after 5 seconds
    setTimeout(() => {

        // Start slide out animation
        notification.classList.add("hide");

        // Remove notification from page
        setTimeout(() => {

            notification.remove();

        }, 400);

    }, 5000);

}


// ==========================================
// 8. VISITOR LOCATION MAP
// ==========================================

function loadVisitorMap() {

    fetch("https://mantracx-project.onrender.com/api/analytics/map")

        .then(response => response.json())

        .then(data => {

            console.log("Visitor Map Data:", data);

            if (!data.success) {

                console.log("Map data loading failed");

                return;
            }


            // Create map only once
            if (!visitorMap) {

                visitorMap = L.map("visitorMap").setView(
                    [17.385, 78.4867],
                    11
                );


                // Add OpenStreetMap tiles
                L.tileLayer(
                    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
                    {
                        attribution: "&copy; OpenStreetMap contributors"
                    }
                ).addTo(visitorMap);


                // Create marker layer
                visitorMarkerLayer = L.layerGroup().addTo(visitorMap);

            }


            // Remove old markers
            visitorMarkerLayer.clearLayers();


            // Add visitor markers
            data.mapData.forEach(visitor => {

                const marker = L.marker([

                    visitor.latitude,
                    visitor.longitude

                ]);


                // Show location and visitor count on click
                marker.bindPopup(`

                    <b>${visitor.area}</b><br>

                    City: ${visitor.city}<br>

                    State: ${visitor.state}<br>

                    Total Visitors: ${visitor.totalVisitors}

                `);


                marker.addTo(visitorMarkerLayer);

            });


            console.log("Visitor Map Updated:", data.mapData);

        })

        .catch(error => {

            console.log("Map Loading Error:", error);

        });

}


// ==========================================
// 9. LOAD ALL DASHBOARD DATA
// ==========================================

// Load dashboard data when page opens

loadSummary();

loadHourly();

loadDaily();

loadLocation();

loadVisitorMap();
