"""Route forecast sampling helpers. Model estimates, never street measurements."""
from math import radians, sin, cos, asin, sqrt, isfinite
from datetime import datetime, timedelta

def distance_km(a, b):
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    h = sin((lat2-lat1)/2)**2 + cos(lat1)*cos(lat2)*sin((lon2-lon1)/2)**2
    return 6371 * 2 * asin(sqrt(min(1, max(0, h))))

def sample_route(points, duration_seconds, departure, max_samples=20):
    """Sample actual route vertices, with approximate proportional arrival times."""
    if not 2 <= len(points) <= 100000 or not 2 <= max_samples <= 100:
        raise ValueError("Invalid route or sample count")
    if not isfinite(duration_seconds) or duration_seconds < 0 or departure.tzinfo is None:
        raise ValueError("Invalid duration or timezone")
    for lat, lon in points:
        if not (isfinite(lat) and isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError("Invalid coordinates")
    cumulative = [0.0]
    for a, b in zip(points, points[1:]):
        cumulative.append(cumulative[-1] + distance_km(a,b))
    total = cumulative[-1]
    if total == 0:
        raise ValueError("Empty route")
    count = min(max_samples, max(2, int(total / 5) + 2))
    indices = {0, len(points)-1}
    j = 0
    for i in range(1, count-1):
        target = total*i/(count-1)
        while j < len(points)-1 and cumulative[j] < target:
            j += 1
        indices.add(j)
    return [{"latitude": points[i][0], "longitude": points[i][1],
             "distance_km": round(cumulative[i], 3),
             "estimated_arrival": (departure + timedelta(seconds=duration_seconds*cumulative[i]/total)).isoformat(),
             "visibility_m": None, "data_status": "UNAVAILABLE"} for i in sorted(indices)]

def visibility_status(value):
    if not isinstance(value, (int, float)) or isinstance(value, bool) or not isfinite(value) or value < 0:
        return "UNAVAILABLE"
    if value < 200:
        return "VERY_LOW_VISIBILITY_ESTIMATE"
    if value < 1000:
        return "REDUCED_VISIBILITY_ESTIMATE"
    return "NO_LOW_VISIBILITY_INDICATED_BY_MODEL"
