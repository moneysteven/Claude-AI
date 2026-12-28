# Setting up a GPS tracker on a school bus (one page)

For whoever installs the trackers. Any GPS tracker that can send an HTTPS request works: ScholarHelm does not need one brand. Written 28 December 2026.

## 1. Get the tracker ID and secret

The school admin opens **More > Buses, trackers and routes**, taps the bus, then **Add tracker**. The app shows a **tracker ID** and a **secret** once. Type or paste both into the tracker's settings straight away: the secret cannot be shown again (only a scrambled copy is kept). If it is lost, the admin taps **Replace secret** (same tracker ID, new secret).

## 2. Where to send

- **Web address:** `https://<the school's project>.supabase.co/functions/v1/bus-tracker` (the exact address is on the set-up card in the app and on **Bus settings**).
- **Method:** `POST` over HTTPS.
- **Header:** `Authorization: Tracker <secret>`. If the tracker cannot set that header, send `X-Tracker-Secret: <secret>` instead.
- **Body:** JSON (`Content-Type: application/json`) or a web form (`Content-Type: application/x-www-form-urlencoded`). At most 2 KB.

## 3. Fields

| Field | Needed | Other names accepted | Notes |
|---|---|---|---|
| `tracker_id` | yes | `id`, `device_id` | The tracker ID from the app |
| `lat` | yes | `latitude` | Decimal degrees, must be inside Jamaica |
| `lng` | yes | `lon`, `long`, `longitude` | Decimal degrees |
| `heading` | no | `course`, `bearing` | 0 to 359 degrees |
| `speed` | no | `speed_kmh` (km/h), `speed_knots` (knots) | km/h unless `speed_unit` says otherwise |
| `speed_unit` | no | `units` | `kmh`, `knots`, `mph` or `ms` (metres a second) |
| `recorded_at` | no | `timestamp`, `time`, `fix_time` | ISO time, or Unix seconds or milliseconds. Not more than 30 seconds ahead or 10 minutes old |
| `accuracy` | no | | Metres, 0 to 5000 |
| `bus_id` | no | | Ignored for choosing the bus: the tracker always moves the bus it was added to. If it names another bus, the answer says `"bus_id_ignored": true` |

Send each field once. Two names for the same thing (for example `lat` and `latitude` together) are refused rather than guessed.

## 4. Example

```
curl -X POST https://<project>.supabase.co/functions/v1/bus-tracker \
  -H "Authorization: Tracker <secret>" \
  -H "Content-Type: application/json" \
  -d '{"tracker_id":"<tracker ID>","lat":18.0127,"lng":-76.7969,"heading":90,"speed":32}'
```

The same as a form: `tracker_id=<tracker ID>&lat=18.0127&lng=-76.7969&course=90&speed=17&speed_unit=knots`

A good answer is `200` with `{"ok":true,"stored":true,"bus_id_ignored":false}`.

## 5. How often

Every 5 to 15 seconds while the bus is moving. Not faster than once every 3 seconds (faster reports are refused with `429`). A bus shows as **Live** on the Map for 3 minutes after its last report (the admin can choose 2, 3, 5 or 10 minutes in **Bus settings**), then as "Last seen N min ago".

## 6. What the answers mean

| Answer | Meaning | What to do |
|---|---|---|
| `200` | Stored | Nothing |
| `400 invalid_input` | A field is missing, not a number, sent twice, or the body is over 2 KB or not JSON or a form | Check the field names above |
| `401 not_allowed` | Wrong tracker ID or secret, the tracker was removed, or it is locked | Check the secret. After 10 wrong secrets in 15 minutes the tracker is locked: the admin taps **Unlock** on the bus |
| `403 tracking_off` | The school has switched bus tracking off in Bus settings | Ask the school admin |
| `422 outside_jamaica` | The position is outside Jamaica | Check the GPS fix |
| `422 bad_time` | The time is more than 30 seconds ahead or 10 minutes old | Set the tracker's clock, or leave the time out |
| `429 rate_limited` | Sent within 3 seconds of the last report | Send less often |
| `500 error` | Something failed on our side | Try again on the next report |

No child's name or stop is ever sent to or from the tracker.
