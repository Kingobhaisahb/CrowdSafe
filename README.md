# 🚀 CrowdSafe — AI-Powered Crowd-Aware Navigation System

## 📌 Overview
CrowdSafe is a real-time mobile application that helps users navigate safely by avoiding crowded areas.  
Unlike traditional navigation apps that optimize only for speed, CrowdSafe prioritizes **safety and crowd density** using live user data and predictive analysis.

---

## ❗ Problem
Current navigation systems (like Google Maps) focus only on **fastest or shortest routes** and completely ignore **crowd density**, which can lead to unsafe situations during:
- Public events  
- Metro rush hours  
- Emergency evacuations  

---

## 💡 Solution
CrowdSafe introduces a **safety-first navigation system** that:
- Detects real-time crowd density  
- Classifies zones (low, medium, high)  
- Suggests safer routes  
- Predicts future crowd buildup  
- Provides explainable alerts  

---

## ⚙️ How It Works
1. Users share live location data  
2. Data is stored in Firebase Realtime Database  
3. System calculates crowd density  
4. Zones are created (🟢 Low | 🟡 Medium | 🔴 High)  
5. Multiple routes are fetched using Google Directions API  
6. Routes are evaluated based on crowd risk  
7. Safest route is recommended  
8. Future congestion is predicted using movement patterns  

---

## 🔥 Key Features
- 📍 Real-Time User Tracking  
- 🧮 Crowd Density Detection  
- 🗺️ Smart Zone Formation  
- 🧭 Crowd-Aware Routing  
- 🔀 Multi-Route Decision Engine  
- 🔮 Predictive Crowd Analysis  
- ⚠️ Explainable Alerts  
- 🔍 Location Search (Google Places API)  
- 🧹 Self-Cleaning System  
- 👥 User Count-Based Density Calculation  

---

## 🧰 Tech Stack
- **Frontend:** React Native (Expo)  
- **Backend:** Firebase Realtime Database  
- **APIs:** Google Directions API, Google Places API  
- **Location Services:** Expo Location API  
- **Utilities:** Geolib, AsyncStorage  

---

## 🏆 Advantages
- Safety-based routing instead of fastest path  
- Real-time crowd awareness  
- Predictive crowd intelligence  
- Transparent and explainable alerts  

---

## 📌 Use Cases
- Public events and festivals  
- Emergency evacuation planning  
- Metro and daily commuting  
- Smart city navigation  

---

## 🚀 Future Scope
- Machine learning-based predictions  
- Heatmap visualization  
- Integration with public transport  
- Large-scale deployment  

---

## 🎯 Conclusion
CrowdSafe redefines navigation by making **safety the top priority**.  
It combines real-time data and predictive intelligence to help users make **smarter and safer decisions**.

> **“Fast is not always safe — CrowdSafe makes navigation smarter and safer.”**