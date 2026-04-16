import { useEffect, useState } from 'react';
import { StyleSheet, View, Text, Dimensions } from 'react-native';
import MapView, { Marker, Circle } from 'react-native-maps';
import * as Location from 'expo-location';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { useRef } from 'react';
import { Polyline } from 'react-native-maps';
import { ref, set } from 'firebase/database';
import { db } from '../../firebase';
import { onValue } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onDisconnect } from 'firebase/database';
import { getDistance } from 'geolib';
import { TouchableOpacity } from 'react-native';
import { GOOGLE_MAPS_API_KEY } from '@env';

export default function HomeScreen() {
  const [location, setLocation] = useState<any>(null);
  const [density, setDensity] = useState<number>(0);
  const [zones, setZones] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [routeCoords, setRouteCoords] = useState<any[]>([]);
  const [prevLocation, setPrevLocation] = useState<any>(null);
  const [predictedZones, setPredictedZones] = useState<any[]>([]);
  const [selectedPrediction, setSelectedPrediction] = useState<any>(null);
  const [searchedLocation, setSearchedLocation] = useState<any>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [demoZone, setDemoZone] = useState<any>(null);

  const getSafeZone = (zones: any[]) => {
  return zones.find(z => z.count <= 2);
};

const getOrCreateUserId = async () => {
  let id = await AsyncStorage.getItem('userId');

  if (!id) {
    id = Math.random().toString(36).slice(2);
    await AsyncStorage.setItem('userId', id);
  }

  return id;
};

const safeZone = getSafeZone(zones);

const isCrowded = density > 15;

const mapRef = useRef<MapView>(null);


const getDensityStatus = (density: number) => {
  if (density <= 5) return "🟢 Low";
  if (density <= 15) return "🟡 Medium";
  return "🔴 High";
};

const generateZonesFromUsers = (users: any[]) => {
  let zones: any[] = [];

  users.forEach(user => {
    let found = false;

    for (let zone of zones) {
      const distance = getDistance(
        { latitude: zone.latitude, longitude: zone.longitude },
        { latitude: user.latitude, longitude: user.longitude }
      );

      if (distance < 200) {
        zone.count += 1;
        found = true;
        break;
      }
    }

    if (!found) {
      zones.push({
        latitude: user.latitude,
        longitude: user.longitude,
        count: 1,
      });
    }
  });

  return zones;
};

const getZoneColor = (density: number) => {
  if (density <= 5) return 'rgba(34,197,94,0.4)';   
  if (density <= 15) return 'rgba(234,179,8,0.4)';  
  return 'rgba(239,68,68,0.4)';     
};

const calculateDensityFromUsers = (location: any, users: any[]) => {
  let count = 0;

  users.forEach(user => {
    const distance = getDistance(
      { latitude: location.latitude, longitude: location.longitude },
      { latitude: user.latitude, longitude: user.longitude }
    );

    if (distance < 200) count++;
  });

  return count;
};

const decodePolyline = (t: string) => {
  let points = [];
  let index = 0, lat = 0, lng = 0;

  while (index < t.length) {
    let b, shift = 0, result = 0;
    do {
      b = t.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);

    let dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = t.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);

    let dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lng += dlng;

    points.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }

  return points;
};

const getRoute = async (origin: any, destination: any) => {
  try {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&alternatives=true&key=${GOOGLE_MAPS_API_KEY}`
    );

    const data = await res.json();

    if (data.routes && data.routes.length > 0){
      let bestRoute: any[] = [];
      let bestScore = Infinity;

data.routes.forEach((route: any) => {
  const points = route.overview_polyline.points;
  const decoded = decodePolyline(points);

  let risk = 0;

  decoded.forEach((point: any) => {
    zones.forEach((zone: any) => {
      const d = getDistance(
        { latitude: point.latitude, longitude: point.longitude },
        { latitude: zone.latitude, longitude: zone.longitude }
      );

      if (d < 200 && zone.count > 5) {
        risk += 1;
      }
    });
  });

  // optional: include distance
  const distance = route.legs[0].distance.value;
  const score = risk * 1000 + distance;

  if (score < bestScore) {
    bestScore = score;
    bestRoute = decoded;
  }
});

setRouteCoords(bestRoute);
    }
  } catch (err) {
    console.log("Route error:", err);
  }
};

const generatePredictedZones = (users: any[]) => {
  let predicted: any[] = [];

  users.forEach(user => {
    if (!user.prevLat || !user.prevLng) return;

    const vector = {
      lat: user.latitude - user.prevLat,
      lng: user.longitude - user.prevLng,
    };

    const offsetLat = vector.lat > 0 ? 0.0002 : -0.0002;
    const offsetLng = vector.lng > 0 ? 0.0002 : -0.0002;

    const future = {
      latitude: user.latitude + vector.lat * 5 + offsetLat,
      longitude: user.longitude + vector.lng * 5 + offsetLng,
    };

    let reason = "Crowd building from nearby users";

    if (Math.abs(vector.lat) > Math.abs(vector.lng)) {
      reason = vector.lat > 0
        ? "Users moving north toward this area"
        : "Users moving south toward this area";
    } else {
      reason = vector.lng > 0
        ? "Users moving east toward this area"
        : "Users moving west toward this area";
    }

    predicted.push({
      latitude: future.latitude,
      longitude: future.longitude,
      count: 1,
      reason,
    });
  });

  return predicted;
};

const getEstimatedCrowd = (location: any) => {
  const random = Math.random();

  if (random < 0.4) return { level: "Low", color: "green" };
  if (random < 0.75) return { level: "Medium", color: "yellow" };
  return { level: "High", color: "red" };
};

const generateNearbySafeZone = (location: any) => {
  const offset = 0.002; // small distance (~100m)

  const randomLat = location.latitude + (Math.random() - 0.5) * offset;
  const randomLng = location.longitude + (Math.random() - 0.5) * offset;

  return {
    latitude: randomLat,
    longitude: randomLng,
  };
};

const generateDemoZone = (location: any) => {
  const distance = 0.005; // farther than before (~200–300m)

  const angle = Math.random() * 2 * Math.PI;

  return {
    latitude: location.latitude + distance * Math.cos(angle),
    longitude: location.longitude + distance * Math.sin(angle),
  };
};

useEffect(() => {
  if (!userId || isSearching) return;

  let interval: any;

  (async () => {
    let { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;

    let loc = await Location.getCurrentPositionAsync({});

    if (!isSearching) {
      setLocation(loc.coords);
    }

    interval = setInterval(async () => {
      let updatedLoc = await Location.getCurrentPositionAsync({});
      setPrevLocation({
        latitude: updatedLoc.coords.latitude,
        longitude: updatedLoc.coords.longitude,
      });

      if (!isSearching) {
        setLocation(updatedLoc.coords);
      }

      const userRef = ref(db, 'users/' + userId);

      set(userRef, {
        latitude: updatedLoc.coords.latitude,
        longitude: updatedLoc.coords.longitude,
        prevLat: location?.latitude || updatedLoc.coords.latitude,
        prevLng: location?.longitude || updatedLoc.coords.longitude,
        timestamp: Date.now(),
      });

      onDisconnect(userRef).remove();

    }, 5000);
  })();

  return () => clearInterval(interval);
}, [userId, isSearching]);

useEffect(() => {
  const usersRef = ref(db, 'users');

  onValue(usersRef, snapshot => {
    const data = snapshot.val();

    if (data) {
      const now = Date.now();

      const userList = Object.entries(data)
  .filter(([key, user]: any) => {
    const now = Date.now();
    return now - user.timestamp < 10000 && !key.startsWith('demo');
  })
  .map(([_, user]) => user);

      setUsers(userList);
    }
  });
}, []);

useEffect(() => {
  if (location && users.length > 0) {
    const d = calculateDensityFromUsers(location, users);
    setDensity(d);
  }
}, [location, users]);

useEffect(() => {
  getOrCreateUserId().then(id => setUserId(id));
}, []);

useEffect(() => {
  if (isCrowded && safeZone && location) {
    getRoute(location, safeZone);
  }
}, [isCrowded, safeZone, location]);

useEffect(() => {
  if (users.length > 0) {
    const predicted = generatePredictedZones(users);
    setPredictedZones(predicted);
  }
}, [users]);

useEffect(() => {
  if (users.length > 0) {
    const newZones = generateZonesFromUsers(users);
    setZones(newZones);
  }
}, [users]);

return (
  <View style={styles.container}>

    <GooglePlacesAutocomplete
  placeholder="Search location"
  fetchDetails={true}
  onPress={(data, details = null) => {
  if (!details) return;

  const lat = details.geometry.location.lat;
  const lng = details.geometry.location.lng;

  setLocation({
    latitude: lat,
    longitude: lng,
  });

  setSearchedLocation({
    latitude: lat,
    longitude: lng,
  });

  // 🔥 ADD THIS PART HERE
  const demoRef1 = ref(db, 'users/demoA');
  const demoRef2 = ref(db, 'users/demoB');

  set(demoRef1, {
    latitude: lat + 0.0003,
    longitude: lng + 0.0003,
    prevLat: lat,
    prevLng: lng,
    timestamp: Date.now(),
  });

  set(demoRef2, {
    latitude: lat - 0.0003,
    longitude: lng - 0.0003,
    prevLat: lat,
    prevLng: lng,
    timestamp: Date.now(),
  });

setTimeout(() => {
  setIsSearching(false);
}, 3000);
}}
  query={{
    key: GOOGLE_MAPS_API_KEY,   
    language: "en",
  }}
  styles={{
    container: {
      position: 'absolute',
      top: 50,
      left: 20,
      right: 20,
      zIndex: 1,
    },
    textInput: {
      backgroundColor: 'white',
      borderRadius: 10,
      padding: 10,
    },
  }}
/>


    {/* 🗺️ MAP */}
    {location ? (
    <MapView
  ref={mapRef}
  style={styles.map}
  region={{
    latitude: location.latitude,
    longitude: location.longitude,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  }}
  showsUserLocation={true}
>
  <Marker
    coordinate={{
      latitude: location.latitude,
      longitude: location.longitude,
    }}
    title="You"
  />

  {demoZone && (
  <>
    <Circle
      center={demoZone}
      radius={120}
      fillColor="rgba(34,197,94,0.4)"
      strokeColor="green"
    />

    <Marker coordinate={demoZone} pinColor="green" />
  </>
)}

  {searchedLocation && (
  <Marker
    coordinate={searchedLocation}
    onPress={() => {
      const estimate = getEstimatedCrowd(searchedLocation);

      setSelectedPrediction({
        latitude: searchedLocation.latitude,
        longitude: searchedLocation.longitude,
        reason: `Estimated crowd level: ${estimate.level}`,
      });
    }}
  >
    <View
      style={{
        width: 30,
        height: 30,
        backgroundColor: '#3b82f6',
        justifyContent: 'center',
        alignItems: 'center',
        transform: [{ rotate: '45deg' }],
      }}
    >
      <Text
        style={{
          color: 'white',
          transform: [{ rotate: '-45deg' }],
          fontWeight: 'bold',
        }}
      >
        !?
      </Text>
    </View>
  </Marker>
)}

  {predictedZones.map((zone, index) => (
  <Marker
    key={`pred-${index}`}
    coordinate={{
      latitude: zone.latitude,
      longitude: zone.longitude,
    }}
    onPress={() => setSelectedPrediction(zone)}
  >
    <View
      style={{
        width: 30,
        height: 30,
        backgroundColor: '#3b82f6',
        justifyContent: 'center',
        alignItems: 'center',
        transform: [{ rotate: '45deg' }], // diamond → looks like warning
      }}
    >
      <Text
        style={{
          color: 'white',
          transform: [{ rotate: '-45deg' }],
          fontWeight: 'bold',
        }}
      >
        !?
      </Text>
    </View>
  </Marker>
))}

  {users.map((user: any, index: number) => (
  <Marker
    key={user.timestamp || index}
    coordinate={{
      latitude: user.latitude,
      longitude: user.longitude,
    }}
    pinColor="red"
  />
))}

  {routeCoords.length > 0 && (
  <Polyline
    coordinates={routeCoords}
    strokeWidth={4}
    strokeColor="#38bdf8"
  />
)}

  {zones.map((zone, index) => {
  let color =
    zone.count <= 2 ? 'rgba(34,197,94,0.4)' :
    zone.count <= 5 ? 'rgba(234,179,8,0.4)' :
    'rgba(239,68,68,0.4)';

  return (
    <Circle
      key={index}
      center={{
        latitude: zone.latitude,
        longitude: zone.longitude,
      }}
      radius={150}
      fillColor={color}
      strokeColor={color}
    />
  );
})}

  {/* 🔥 SAFE ZONE (ONLY IF CROWDED) */}
{isCrowded && safeZone && (
  <Circle
    center={{
      latitude: safeZone.latitude,
      longitude: safeZone.longitude,
    }}
    radius={200}
    fillColor="rgba(17, 218, 91, 0.6)"
    strokeColor="green"
    strokeWidth={3}
  />
)}


</MapView>
    ) : (
      <Text style={styles.loading}>Getting location...</Text>
    )}

    {/* 📊 BOTTOM PANEL */}
    <View style={styles.bottomPanel}>
  <Text style={styles.panelTitle}>Crowd Status</Text>

  <Text style={styles.panelText}>
    Density: {getDensityStatus(density)}
  </Text>

<TouchableOpacity
  style={{
    backgroundColor: '#38bdf8',
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
    alignItems: 'center',
  }}
  onPress={() => {
    if (location) {
      const zone = generateDemoZone(location);
      setDemoZone(zone);

      getRoute(location, zone);
    }
  }}
>
  <Text style={{ color: '#020617', fontWeight: '700' }}>
    🧭 Show Safest Route
  </Text>
</TouchableOpacity>

  <Text style={styles.panelText}>
    Safety: {density > 15 ? "⚠️ Avoid Area" : "✅ Safe"}
  </Text>

  {/* 🔥 ADD HERE */}
  {isCrowded && routeCoords.length === 0 && (
    <Text style={{ color: 'red', marginTop: 5 }}>
      ⚠️ No safe route available
    </Text>
  )}
</View>

{selectedPrediction && (
  <View
    style={{
      position: 'absolute',
      bottom: 120,
      left: 20,
      right: 20,
      backgroundColor: '#1e293b',
      padding: 15,
      borderRadius: 15,
    }}
  >
    <Text style={{ color: '#3b82f6', fontSize: 16, fontWeight: '600' }}>
      🔺 Predicted Crowd
    </Text>

    <Text style={{ color: 'white', marginTop: 5 }}>
      {selectedPrediction.reason}
    </Text>

    <Text style={{ color: '#94a3b8', marginTop: 5 }}>
      Based on user movement patterns
    </Text>

    <Text
      style={{ color: '#38bdf8', marginTop: 10 }}
      onPress={() => setSelectedPrediction(null)}
    >
      Close
    </Text>
  </View>
)}

    {/* 🔥 FLOATING CARD (OPTIONAL INFO) */}
    <View style={styles.card}>
      <Text style={styles.title}>CrowdSafe</Text>
      <Text style={styles.subtitle}>AI Crowd Monitor</Text>

      <Text style={{ color: 'white', marginTop: 5 }}>
        Density: {density}
      </Text>
    </View>

  </View>
);
}

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  map: {
    width: width,
    height: height,
  },
  bottomPanel: {
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  backgroundColor: '#020617',
  padding: 20,
  borderTopLeftRadius: 20,
  borderTopRightRadius: 20,
},

panelTitle: {
  color: '#38bdf8',
  fontSize: 18,
  fontWeight: '600',
  marginBottom: 5,
},

panelText: {
  color: 'white',
  fontSize: 14,
},
  loading: {
    color: 'white',
    textAlign: 'center',
    marginTop: 50,
  },
  card: {
    position: 'absolute',
    top: 120,
    left: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    padding: 15,
    borderRadius: 15,
  },
  title: {
    color: '#38bdf8',
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 14,
  },

  searchBar: {
  position: 'absolute',
  top: 50,
  left: 20,
  right: 20,
  backgroundColor: 'white',
  padding: 12,
  borderRadius: 10,
  zIndex: 1,
},
});