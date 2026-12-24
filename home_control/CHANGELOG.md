# Changelog

## 1.21.0
- **Manual for lighting, for the whole house or one group.** **Manual** sits between Schedules and Away on the Lights page. In Manual nothing is switched by a schedule or by movement: lights and sockets stay as they are until someone changes them, here, at a switch or from Home Assistant, and a change made here lasts until it's changed again (or for the 30 min to 4 h picked, then back to how it was). Switching back to **Schedules**, each group is left as it is until its next scheduled change, then follows its schedule. Each group's details have a **Schedule / Manual** switch, so one group can be in Manual while the rest follow their schedules, or one can stay on its schedule while the house is in Manual. A group's own Manual lasts through Away (Away comes first while it lasts). Scenes and All off work as usual in Manual and last until changed. `sensor.home_lighting` reads Manual, and `lighting_control_mode` with `mode: manual` sets it from Home Assistant.

## 1.20.0
- **Manual, for the whole house or one room.** **Manual** sits next to Schedules, Away and Off. In Manual every room stays at the temperature it has now, ignoring its schedule, until someone changes it: on the room's card, on its radiator, or from Home Assistant. A change made that way stays until the next change, not just until the next scheduled time. Switching back to **Schedules**, each room keeps its temperature until its next scheduled change and then follows its schedule (warming early for that change still happens). Each room's own page has a **Schedule / Manual** switch, so one room can be in Manual while the rest follow their schedules, or one room can stay on its schedule while the house is in Manual. A room's own Manual lasts through Away and Off (Away comes first while it lasts). Boost and Snooze work on top of Manual and hand back to it afterwards. Changes made in Manual aren't used to suggest schedule changes. The Home Assistant select `select.home_control_heating_mode` has Manual too, and `sensor.home_heating` reads Manual.

## 1.19.0
- **Gas this winter (Insights).** How this winter's gas compares with last winter's at the same outside temperatures, from the gas meter in Home Assistant's Energy dashboard: the winter so far, the last 4 weeks and the last 7 days, with what it cost at today's price; a chart of the last 8 weeks beside what last winter would have used for the same weather; what hot water and cooking take; what an hour of the boiler burns; last winter's total; and each room's share of the heating over the last week. Last winter's heating days give how much gas a day takes for how cold it is, so a colder week doesn't look like a worse one.
- **Radiator valves against the room's thermometer.** A radiator valve measures beside its radiator, and often reads colder than the room while the radiator's off, so a room going by its valves can be kept a degree or two warmer than its schedule (and heated at night when it's already warm). Home Control now compares the valves with a thermometer in the room (the room's own, or one that seems to be in it by name) whenever the radiator's been off for 45 minutes. A room going by valves that read a degree or more off is under Needs attention, with a link to choose its thermometer; the room's page and Insights say how far off each room's valves read. For a room going by its thermometer, the difference is allowed for if the thermometer stops reporting.
- **Fixed: the outside temperature found automatically could be a car's** (its own outside temperature sensor, which is wherever the car is, or unknown while it's asleep). A car's is never used now, nor a sensor that isn't reading; if there's no outdoor thermometer, it's the weather service.

## 1.18.4
- **Fixed: the boiler coming on for a minute at a time when a room was warming early.** When a room warms early for a scheduled rise, when it starts depends on how warm it is. A reading 0.1° higher (a radiator valve warming as it opens) moved the start a minute later than now, so the room stopped, started again a minute later, and the boiler ran for a minute while the valves went back and forth. Once a room has started warming early, it now carries on until the scheduled time or until it's warm.
- **Fixed: Fire rooms together trying to join a room paused for an open window**, several times a second until the pause ended (filling the add-on log). A room that's held off isn't asked, and a room that doesn't join isn't asked again for 10 minutes.
- **The boiler's minimum run heats the room it came on for.** If a room is warm before the boiler has run its minimum (Settings → Heating → Boiler), that room's radiators now stay open until it has, rather than closing with the boiler still firing. The boiler settings say that 5 and 3 minutes suit most boilers, and when yours are shorter.

## 1.18.3
- **Fixed: a light switched on or off outside Home Control not showing on the Lights page.** Home Control saw the change, but the page's live connection could go quiet without closing when the phone or Mac slept, or the Home Assistant app was in the background, so the page stopped updating until it was reloaded. Now the page catches up as soon as it's back in view, and otherwise reconnects within about a minute and a half of hearing nothing. The same goes for the Energy, Cameras and Wi-Fi pages (Heating already did this).

## 1.18.2
- **Fixed: the Home Assistant app on a Mac crashing when you click a time** (adding a change to a new lighting group's schedule). On a computer, every time box in Home Control is now one you type the time into: "18:30", "1830", "6:30" or just "18". The whole time is selected when you click it, so typing replaces it. The up and down arrow keys move it 5 minutes (an hour with Shift), and anything that isn't a time goes back to what it was. Phones and tablets keep their own time picker, and a new change no longer opens it by itself.

## 1.18.1
- **Fixed: a room's humidity missing for a while after an update.** Just after the app starts, Home Assistant's list of which sensors belong to which device may not have arrived yet; the app then matched the thermometer's humidity sensor by name, which a "temp" in the device's name threw (a monitor named "Heidi And Annie's Temp Monitor"), and it didn't look again for 10 minutes. Now the name match goes by the end of the thermometer's ID, and it looks again as soon as the device list arrives.
- Fixed: the History chart could say "Invalid time value" for a week or more in the first minute after installing, before Home Control had kept anything.

## 1.18.0
- **A room thermometer that stops reporting is noticed.** A battery thermometer that drops off its network (Zigbee, say) keeps showing its last reading, and Home Assistant only marks it offline hours later (ZHA: six hours), so a room going by it could heat all evening: a reading stuck at 18.4° in a room aiming for 19° keeps the boiler on. Home Control now watches when each room's thermometer last reported (a report of the same reading counts too), and counts it as stopped when it hasn't reported for an hour and a half, when it's offline in Home Assistant, or, while the room's heating, after half an hour with nothing from it while the radiators have warmed 1.5°.
- Meanwhile the room goes by its radiators' own readings (they read a little warm, being next to the radiator, so it heats a little less), or, if you'd rather, its heating is turned off (frost protection): Settings → Heating → How it behaves → **When a room thermometer stops reporting**, with how long counts. A room with no readings from its radiators has its heating turned off. As soon as the thermometer reports again, the room goes back to it.
- It's under Needs attention (and on the dashboard card), on the room's card and page with what to check, in Activity, and in Home Assistant's notifications; turn on a phone alert in Settings → Heating → Phone alerts. Nothing is learned from the radiators' readings meanwhile.

## 1.17.0
- **Humidity.** A room whose thermometer measures humidity too (most do) now shows it: on its card under the temperature, on its page, on the History chart, in Insights and on the dashboard card. It's found automatically on the thermometer's device; choose another sensor, or none, under **Humidity** in the room's settings. A radiator that reports humidity itself is used for a room without a thermometer.
- **Damp and condensation.** What matters for mould is how humid the air is against the coldest bits of wall (corners, round the windows), which get colder the colder it is outside: a room at 18° and 60% is about 80% humid at its corners on a 0° night, and mould grows where that lasts. Each room's page says how humid its coldest spots are now, whether to expect condensation on the windows, and over the last week whether there's a mould risk or damp at times, with what helps (airing, extractor, washing, a dehumidifier, and how much a degree warmer would help). The card is flagged **Damp** or **Condensation**, and Insights has **Damp and condensation** for every room. The last 10 days are filled in from Home Assistant's history.
- **The History chart**: a room with humidity has **Temperature** and **Humidity**, the second with its coldest spots and a line at 80%; All rooms has a **Humidity** measure. The tooltip and table have the humidity too.
- A room's page lists its thermometer, with its temperature and humidity, above the radiators' own readings (which are taken right next to the radiator, so they read warmer).
- `sensor.home_heating`'s rooms have `humidity`, `damp` and `condensation`; a room's `climate.home_control_…` entity has its humidity. Add `humidity: false` to the dashboard card to leave it out.

## 1.16.2
- **Fixed: rooms "losing heat 200% faster than usual" as the weather turns cold.** Heat loss is measured from the air, but most of a room's warmth is in its walls and furniture. On cold days they sit cooler under the heated air, so the air falls into them faster once the radiators go off, and the heating runs more often, so the stretches with no heat come sooner after it. With nothing wrong, a room reads a quarter faster in mid-November than in mid-October, and two-thirds faster in a cold snap, and the check compared that with the milder month before. Now each room's last two days are compared only with its own days that were as cold or colder (over the last two months), so the first cold spell of the winter builds its cold-weather usual rather than raising notices. Each of the two days also has to be at least half the threshold faster on its own, so one odd day isn't enough. In a simulated autumn the old check raised a notice for an unchanged room more than half the time; now it doesn't, and it still finds a new draught as often. Notices already showing go when the next check runs (within half an hour), with a line in Activity saying why.

## 1.16.1
- **Fixed: reading a chart on a phone.** On iPhone, touching and holding a room card's graph (or any chart) selected the text beside it instead of showing the reading, and the reading vanished as soon as you lifted your finger. Now touch and hold, or drag along the chart, to move the reading; it stays a few seconds after you lift your finger, and nothing gets selected. Up and down still scrolls the page.

## 1.16.0
- **Heating history, as far back as you like.** The chart under the rooms (the last 24 hours until now) has a choice of range: the last 6 or 12 hours, 24 hours, 2, 3, 7, 14, 30 or 90 days, the last year, or chosen dates. Pick a room for its temperature, target and outside with shading where it heated, as on its card, or All rooms to compare them; above the chart, how long it heated, its average temperature, the boiler's hours and the outside average. A room's page has **Its heating history**.
- Home Assistant keeps detailed history for about 10 days, so Home Control now keeps its own record every half hour (each room's temperature, target and minutes heated, outside and the boiler), as long as the daily totals (400 days to start with). The last 10 days are filled in from Home Assistant's history the first time, and any gap after the app's been stopped. Before the record starts, a range of two weeks or more is drawn in days from the daily totals.
- With one room picked, the chart now shades when that room heated (as its card does) rather than when the boiler fired.

## 1.15.4
- **All off in…** on the Lighting page, next to All off: choose 10 seconds, 30 seconds, 1, 2, 5, 10, 15 or 30 minutes, 1 or 2 hours, and everything switches off then, until its next scheduled change. The button shows the countdown with **Cancel** until then, and Activity lists it. `sensor.home_lighting` has the time in `all_off_at`.

## 1.15.3
- **Scheduled light changes are in Activity.** Lighting's Activity only listed changes made by hand, scenes and settings; a scheduled change (the lounge on at 06:30, say) was only in the add-on's log. Now each scheduled change that switches something is listed once ("Lounge: on at 70% (schedule)"), as are Away's lived-in lights, and a change made by hand running out says what the schedule then did ("Lounge: back to schedule, off."). Lights on for movement still aren't listed.

## 1.15.2
- **Fixed: rooms "losing heat 300% faster than usual" after a week on Away.** A house left on Away cools right down, walls and all: short bursts of heat to keep a room at 12° warm the air, which drops quickly back into the cold walls, and for a day or two after you're back a warmed room loses heat fast in the same way while its walls catch up. That looked like rooms losing heat three or four times faster than usual. Now the time the house was on Away (or had the heating off), and the two days after, is left out of the losing-heat check, of how fast each room cools in Insights, and of the predictions of when each room next needs heat. Days already counted from an Away are taken out (worked out from Activity for the last 30 days), so the notices go straight away; checking starts again two days after you're back.

## 1.15.1
- **Lived-in lights on dark mornings too.** While the house is on Away, groups set to look lived in can also come on around a time you choose and go off around sunrise, on mornings when it's still dark then (most of the autumn and winter; never in summer, when the sun's up first). Each time varies a little from day to day. Turn it on in Settings → General → Away → **Dark mornings too** (off to start with); a group can have its own morning time, or none, under While away in its settings.

## 1.15.0
- **Away is set in one place: Settings → General → Away** (it was split between Heating → Temperatures, Lighting → Away and General → Away automatically). It has what Away does for the whole house, then switching to it from phone locations. Old links to Lighting's Away page go there.
- **Each room can have its own Away temperature** (Settings → Heating → Rooms → Edit → While away), or use the house's. The Heating page says which ("Away at 12° (Bedroom 15°)"), and Back to Away on a room goes to its own.
- **Each lighting group that looks lived in can have its own evening** while away: when it goes off and how bright (Settings → Lighting → Groups → Edit → While away), or use the house's.
- **Away for the Wi-Fi**: a network, an access point (through its PoE port) or any other PoE port can be switched off while the house is on Away, and put back when someone's back (to its schedule, or on). Set on each in Wi-Fi's settings, with a new **PoE ports** page for anything else a UniFi switch powers (and a name for what's plugged in). All off to start with.

## 1.14.2
- **Outside graph**: the Outside card on the Heating page now has a small graph of the last 24 hours under the day's low and high, like each room's, with a faint line at midnight. Tap or hover for the time and temperature.
- **Fixed: the boiler counted as running while Hive wasn't working.** When the boiler can't be reached in Home Assistant (Hive down, say), Home Control no longer shows or counts it as on: the Heating page says Boiler control offline, a room that wants heat says **Can't heat** instead of Heating, and that time isn't added to the boiler's or rooms' heating time in Today, the room cards or Insights, or learned from. The dashboard card and `binary_sensor.home_boiler` show it as unavailable. It doesn't try to switch the boiler meanwhile, and rooms that still want heat start again as soon as it's back.
- The heating time already counted during an outage is taken back out once, from when Home Assistant's history shows the boiler couldn't be reached (the last 10 days), and noted in Activity.

## 1.14.1
- **Told when Hive stops working in Home Assistant.** If the integration behind your radiators and boiler (Hive, or whichever they use) fails to set up, needs signing in again, keeps failing to connect, is turned off, or has every device unavailable, Home Control can't change them, so it now says so: first under Needs attention (in the app and on the dashboard card, with a button to open it in Home Assistant and what to do meanwhile), in Home Assistant's notifications (on by default), and on a phone if you choose one in Settings → Heating → Phone alerts. When it's working again, it clears itself and the phone is told.
- Hive's login failure from 20 October 2026 ("Failed to set up", "Failed to get login info") is fixed in Home Assistant 2026.10.3.
- Fixed: a change made by hand four weeks ago to the day could be missed when looking for patterns later in the day than it was made ("3 of the last 4 Fridays" instead of 4).

## 1.14.0
- **Schedules that learn from changes made by hand.** When the same change keeps being made at about the same time, in the same room or group (3 of the last 4 Fridays, 4 of the last 5 weekdays, 6 of the last 7 days), Home Control suggests the schedule change that would have done it: "Lounge: start 21° at 17:00 instead of 17:30 on weekdays", "Lounge lights: turn off at 22:15 instead of 23:30 on Fridays". It counts radiators turned on the knob or in the Hive app, holds and boosts here, lights switched at the wall, from Home Assistant or by voice, but not Home Assistant automations.
  - Suggestions show at the top of the Heating and Lights pages: **Change the schedule**, **Not now** or **Don't suggest this**, and a change made can be undone.
  - Each room and lighting group has a new setting, **Changes made by hand**: suggest a schedule change (the default), change the schedule automatically (with Undo, and noted in Activity), or leave the schedule alone.
  - Heating starts from the last 30 days of Activity, so suggestions can come straight away.

## 1.13.1
- **Fixed: a room that stops early waited too long to heat again.** A room that had learned to stop heating early (say 1.5° early, to let the radiators' leftover heat finish the job) only started again 0.2° below that point, even when it hadn't heated and so had no leftover heat: Heidi & Annie Room sat at 18.6° for 19°, waiting for 17.3°. Now a room only waits while it's actually still warming from its own leftover heat; as soon as it stops rising, or if it wasn't heated at all, it heats again at the usual 0.3° below target.
- **How early a room stops depends on the heat-up**: the full amount after a heat-up from cold, less for a short top-up (whose radiator has less heat left in it), and always at least 0.2° above where it started.
- **Stop early learns only from leftover radiator heat.** A rise of more than the room rose while heating, faster than it warmed while heating, or over an hour after the heat went off (a shower, people in the room, the sun) is no longer counted, and a short top-up only teaches a room to stop less early. What the rooms had learned before is forgotten once (Activity lists it) and relearned from the next few heat-ups.
- **Who changed a radiator**: a change Home Control didn't make now says who made it, in Activity and on the room's page: on the radiator itself or in its own app (Hive), by a named person in Home Assistant, through Home Assistant Cloud (Alexa or Google), or by an automation, script or voice assistant, with what it was and what Home Control wanted.
- **Fixed: "Request failed (401)"** when pressing a button, usually just after opening the phone app from the background, before Home Assistant had renewed the page's session (the press never reached Home Control). It now tries again for a few seconds, and if it still can't get through, says to reload the page.

## 1.13.0
- **Groups, rooms, scenes and Away as Home Assistant entities** (Settings → General → Home Assistant entities, off to start with), for Alexa and Google ("Alexa, turn off the lounge lights"), automations and other dashboards:
  - a **light** for each lighting group (on at its scheduled level, off, brightness and warmth), a **thermostat** for each heating room (a temperature holds until its next change; Off snoozes it; Heat puts it back on its schedule), each **scene**, an **Away** switch for the whole house and the **heating mode**.
  - Each group and room is a Home Assistant device ("Lounge lights", "Lounge heating"), in the area with the same name; renaming one here renames it there. Scenes are named as they are ("Film night"). They do exactly what the same buttons in Home Control do, and show the same state.
  - Made with MQTT discovery through Home Assistant's own MQTT connection: it needs the Mosquitto broker add-on and the MQTT integration, and no password here. Deleting a group or room removes its entity; turning it off removes them all.

## 1.12.1
- **The heating comes on with everyone out: turn it off from the phone.** A new phone alert (Settings → Heating → Phone alerts) asks the phones you tick, with three buttons: **Off for 2 hours** (or 1 to 8 hours), **Off until we're back** (someone's home) and **Off until we're nearly home** (within the Away automatically distance). Off means Away; the schedules come back by themselves. Asked once while everyone's out, not when someone's on the way home or for a boost someone set, and with Away automatically on only if that's been overruled by hand.
- The heating's mode says so on the Heating page and dashboard: "Away until someone's home" / "Away until someone's nearly home".

## 1.12.0
- **Energy**, a fifth part (off to start with: Settings → General → What it looks after). From the Octopus Energy integration, or Home Assistant's Energy dashboard for any supplier.
  - **Today**: the electricity price now, cheap, standard or peak, and when it next changes; today's electricity and gas cost and use (live with an Octopus Home Mini), with the standing charge; the power being used now; and a chart of every half hour's price today and tomorrow, with the cheapest 3 hours ahead shaded (hover or tap for each, or see them as a list).
  - **Intelligent Octopus Go**: the off-peak night and the extra cheap times Octopus adds while the car charges (the whole house gets the cheap price then). The car's charging, when it's planned to charge, and bump charge, charge target, ready-by time and smart charging from here.
  - **Plans**: switch a socket on at the cheapest time before a deadline (the dishwasher, 2 hours, done by 07:00), in one go or split up, every day or once, optionally only below a price. Skip or stop one from here.
  - **History**: each day's electricity and gas cost for 7, 30 or 90 days, and what used the most, from the Energy dashboard.
  - **Phone alerts**: when electricity gets cheap, tomorrow's prices (Agile), and when a plan switches something on.
  - **Dashboard card**: `show: energy`, and `sensor.home_energy` with the price now, today's and tomorrow's prices, the car and the plans.
- **Heating**: without a Home Mini, Octopus's gas cost sensor is the last full day's; Today now says so instead of showing it as today's.
- Losing heat faster than usual: the wind in Insights is in mph.

## 1.11.2
- **"Losing heat faster than usual" allows for the weather.** A mild or windy spell could make a room look far leakier than it is (197% faster, say), because heat loss is measured against the gap to outside, and on a mild day a weather service's reading being a degree or two out is a big share of that gap.
  - Only cool-downs at least 5° above outside count, and the last two days must be faster even if the outside reading was 2° out. The figure shown is the least it could be ("at least 45% faster").
  - Windy days are compared with the room's own windy days (from the weather entity's wind speed). If it's been windier than any day it can compare with, it isn't compared.
  - The figures kept before this version are rebuilt from the last week's history, so any notices showing now are looked at again within a couple of minutes of updating.
- **Dismiss** under a "losing heat faster" notice hides it until the room is back to normal. It comes back only if the room starts losing heat faster again after that, and no phone alert is sent for it meanwhile.

## 1.11.1
- **Renamed devices are followed.** If a light, socket, radiator, thermometer, camera or other device used here gets a new entity ID in Home Assistant, groups, rooms and cameras switch to the new one by themselves, and Activity says so ("Home Assistant renamed switch.kettle_plug to switch.kitchen_kettle: Kitchen follows it"). Before, the old ID just stopped working and the device showed as not found.
  - The app now keeps each device's permanent Home Assistant ID (which never changes) and its last name, so a rename made while the app was off, updating or disconnected is caught when it starts or reconnects. An integration removed and added back is matched by its own ID for the device.
  - A device that has gone shows the last name it had, not its entity ID.
  - A new name (rather than a new ID) already showed straight away. A name changed in the maker's app reaches Home Assistant only when that integration reloads: see Troubleshooting.
  - Renames made before this version can't be matched up: edit the group or room once and tick the new one.

## 1.11.0
- **Each light and socket.** Settings → Lighting → Each light and socket lists every light and socket under its group, with its own switch and, where it dims, its own minus and plus, so one can be turned off without the rest. On or off separately for the Lighting page and the dashboard card (off to start with: a group is one control). A change to one lasts until the group's next scheduled change. A dashboard card can choose for itself with `devices: true` or `devices: false`.
- `sensor.home_lighting`: each group's `devices` now have their name, kind, whether they're on and their brightness, and there's `show_devices`.

## 1.10.1
- **Activity says when each room starts and stops heating, and why**, not just when the boiler switches. Before, a room starting while the boiler was already on for another room left no trace. Now: "Bathroom: heating, warming early to be 19° by 06:30: 18° now, and it warms about 1.8° an hour, so it started 50 min before. The boiler was already on for Main Bedroom", then "Bathroom: warm enough at 18.7°, ready for 19° by 06:30, after 12 min". Starts give the reason (warming early, below its start point, a schedule rise, a boost, a hold, a change on the radiator, Away, frost protection); stops say where it got to.
- Activity can show **Heating on and off** (the boiler and each room) or **Changes** (everything else), as well as everything.
- A room's mini graph says why it was heating when you hover over it ("heating, warming early for 19°").

## 1.10.0
- **Stop early before a drop** (Settings → Heating → Starting and stopping, off to start with). When a room's temperature is about to go down, it stops heating early and lets the radiators' leftover heat carry it to the drop: as early as it can while falling no more than half a degree (from how fast it loses heat and how cold it is outside), up to an hour. "Easing off early for 16° at 22:30".
- **Fire rooms together** (same page, off to start with). While the boiler is on for one room, rooms expected to need heat within 30 minutes start too, so the boiler runs once instead of twice. Only rooms below their stop point join, so none is pushed past its target. "Heating with Bedroom so the boiler runs once".
- **How good the predictions are** (Insights). Each room's next-heat prediction, made an hour and 15 minutes ahead, is compared with when it really started heating: how close, which way out, and any that didn't happen. Rooms that keep cooling faster or slower than measured are corrected for it.
- **Losing heat faster than usual.** Each room's daily heat loss is kept; if the last two days are 40% or more faster than its usual, it's shown under Needs attention and in Insights, with an optional phone alert (Settings → Heating → Phone alerts). Usually a window or trickle vent left open, or a new draught.
- Settings → Heating: "Warm by the scheduled time" is now **Starting and stopping**, with the two new settings.

## 1.9.0
- **When each room heats next.** Every room predicts when it'll next need heat, so when the boiler will next fire: from how fast the room loses heat (the figures from 1.8.0), the weather forecast, its schedule, and the rules the app heats by (the start gap, warming early, leftover radiator heat).
  - Room cards: "Next heat about 22:05, once it's cooled to 20.7°", "Next heat about 04:30, to be 20° by 06:30", or while heating, "Heating until about 21:15" (or "when its target drops"). The mini graph carries on from now as a dashed line, with a dot where it should start heating.
  - **Next heat** beside the rooms: the boiler's next start and for which room (and the one after), or while it's on, **Boiler on until**. The boiler at the top says it too ("Boiler resting, next on about 22:05").
  - Each room's page says how it was worked out ("It's losing about 0.6° an hour now, with 7.8° outside").
  - Dashboard card: a "Next heat about 22:05" line under each room, and the boiler's next start in the heading (`next: false` leaves the room lines out).
  - New `sensor.home_boiler_next` (a timestamp) for dashboards and automations, and `boiler_next`, `boiler_until` and each room's `next_heat` on `sensor.home_heating`.

## 1.8.1
- **Settings is one menu for the whole app.** **General** is at the top (what it looks after, Away automatically, the Dashboard button), then a group for each part that's on: Heating, Lighting, Cameras and Wi-Fi, each split into short pages (Heating: Rooms, Boiler, Temperatures, Warm by the scheduled time, Open windows, How it behaves, Phone alerts, Room cards, Gas cost and outside, History).
  - On a computer or tablet the menu is on the left with the page beside it; the other parts' groups fold away until opened. On a phone the menu is a list and each page opens on its own, with **All settings** to go back.
  - It's the same from every part's Settings tab, and a page in another part opens that part.
  - Links around the app now go straight to the right page ("Choose your boiler in Settings" opens Boiler, and so on).
  - Heating's settings are saved for you if you leave them without pressing **Save settings**.
  - Turning a part off from Settings keeps you in Settings.

## 1.8.0
- **How each room holds its heat**, a new part of Heating → Insights. From the last week of history in Home Assistant, for each room:
  - how fast it warms up on a milder day and on a colder one, so you can see how much the weather slows it;
  - how fast it cools once the heating's off when it's 10° colder outside, and on a 0° day;
  - how long it takes to fall from 20° to 17° on a 5° night;
  - minutes of heating it needs for each cold degree;
  - and whether it holds its heat well, about average or loses it quickly compared with the other rooms.
- Cooling is only measured when a room has had no heat at all (not calling, the boiler off and its radiator cooled), and stops counting when something else warms it, so the sun or cooking don't flatter a room.
- Callouts name the room that holds its heat best, the one that loses it fastest (with what to check) and the one cold days slow most.

## 1.7.3
- **Always-open radiators.** A room whose radiator has no TRV (usually the one with the boiler thermostat) gets heat whenever the boiler runs, for any room. Home Control now spots these (a room with no TRV of its own, only the boiler thermostat) and you can set it per room (Heating → Settings → Edit a room → Radiator valves).
  - Its card counts that heat separately: "Not fired itself · heated twice with other rooms (45m)", or "Fired once · 20m, and twice with other rooms (45m)".
  - Insights shows the extra heat under "Heating, 7 days" ("+ 3.2 h with other rooms") and explains it, as it's why such a room often sits above its target.
  - Its learning ignores heat-ups where another room kept the boiler running after it stopped, so that warmth isn't mistaken for overshoot and doesn't make it stop ever earlier.

## 1.7.2
- **"Heats again below…"** A room that's below its target but isn't heating now says when it will, on its card, on its own page (with the reason: it stops early to let the radiators' leftover heat finish, and starts again a little below that so the boiler doesn't flick on and off), and on the dashboard card ("Heats again below 17.9° · 15° from 22:00"). Before, it just said "On schedule", which looked like a fault.

## 1.7.1
- **Who's on each access point and network.** Each access point on the Access points page, and each network on the Networks page, lists the devices connected to it, with the network or access point and the band each is using. The first six show, with **Show all** for the rest; devices UniFi counts but Home Assistant isn't tracking are noted.
- **Wi-Fi → Settings → Connected devices** turns these lists on and off, for access points and networks separately, and can put the names on the dashboard card too (`show: wifi`). The `sensor.home_wifi` access points and networks then have `devices`.

## 1.7.0
- **Wi-Fi.** A new part of Home Control for UniFi networks, off until you turn it on in Settings → Home Control. It uses Home Assistant's UniFi Network integration, so there's nothing else to set up.
  - **Access points**: each one with who's on it, whether it's online, how long it's been up and whether a firmware update is waiting; switch its status light, restart it, and switch it off and on through the PoE port it's plugged into.
  - **Networks**: switch each Wi-Fi network off and on, see how many devices are on it, and show a QR code for guests to join.
  - **Devices**: everything on the network, with the network, access point and band it's on; filter and search. Devices Home Assistant isn't tracking can be tracked in one press, and devices in the integration's block list can be blocked and allowed.
  - **Schedules**: the status lights off at night, a network off between two times or on only between two times, and an access point off overnight. Each change is made once at its time; switching by hand in between is left alone.
  - Activity lists every change made here or by a schedule.
  - `sensor.home_wifi`, and `show: wifi` on the dashboard card, with status lights and networks switchable from there.

## 1.6.2
- A camera Home Assistant shows as unavailable, but whose pictures keep coming through, now counts as working. UniFi Protect can mark a working camera unavailable; Home Control now looks at the pictures before calling a camera offline (a picture that never changes, as some cloud cameras give while offline, doesn't count). Its Camera settings explain what Home Assistant shows and what to do.
- Home Assistant won't take pictures or clips from a camera it shows as unavailable, so in that case Home Control saves the picture itself, and Activity says why there's no clip.
- Phones are no longer told about an offline camera again after Home Control restarts or updates, or about a camera that was already offline when it was added.
- Offline alerts for a camera that's been down since before today give the day ("Offline since Sun 11 Oct, 07:16").
- The dashboard card shows pictures from a camera Home Control counts as working, even when Home Assistant calls it unavailable.

## 1.6.1
- Fixed a camera showing as offline while it was working, when another integration had added its own "connected" sensor to the camera's device in Home Assistant (UniFi Protect cameras could show this). Only the camera itself, or its own integration's connected sensor, now decides.
- An offline camera now says why: on its picture on the Cameras page, in its Camera settings and in the Settings list (for example "Home Assistant shows the camera as unavailable").

## 1.6.0
- **Cameras.** A new part of Home Control, off until you turn it on in Settings → Home Control. Works with any camera Home Assistant knows about (UniFi Protect, Reolink, Ring, Frigate, Tapo, Hikvision, ONVIF, generic RTSP and more), using its own sensors and settings, so there's nothing to set up per make.
  - A Cameras page with every camera's picture, what it last saw, and Home Assistant's live view a tap away.
  - Movement alerts to the phones you choose, with a picture, saying what was seen ("Person seen", "Someone at the door"). Each camera alerts on its own schedule: always, when everyone's out, between set times, either, or never. A bell on each camera turns its alerts off and on.
  - On movement, a picture and a short clip are saved in Home Assistant's media folder and play from Activity, again on each camera's own schedule.
  - Choose which movement counts per camera (just people, say).
  - Offline cameras are reported, and again when they're back.
  - Each camera's own settings (privacy, recording mode, detection, night vision, floodlight, siren…) in one place, grouped in plain words.
  - `sensor.home_cameras`, and `show: cameras` on the dashboard card, with chosen camera settings switchable from there.
- The app can now save to Home Assistant's media folder (for camera clips and pictures), which Home Assistant lists on the app's page.

## 1.5.0
- **Turn heating or lighting off.** A new **Home Control** section at the top of Settings has a switch for each part, for houses where something else looks after the heating or the lights. Turning a part off asks first, then hands its devices back (radiators and the boiler go back to their own schedules; lights and sockets stay as they are), stops it reacting to Home Assistant, removes its dashboard sensors, and hides its pages and settings. Everything set up is kept: turning it back on carries on where it left off, and lights are left as they are until each group's next scheduled change. At least one part stays on.
- With only one part on, the Heating / Lighting switch at the top gives way to the part's name.
- The **Dashboard button** and **Away automatically** settings have moved into Settings → Home Control, as they're for the whole house. With the heating turned off, Away automatically still looks after the lights.

## 1.4.0
- **Choose which light groups the dashboard card shows.** Each group (Lighting → Settings → Edit) has a new **Dashboard** setting: Show, Hide, or, for a group with a season, show only between its dates. Good for Christmas lights that should only appear in December, or lights you never switch from the dashboard. Hidden groups still follow their schedules and are all still in the app. The Settings list notes which groups are hidden.
- `sensor.home_lighting` lists each group's `card` setting and whether it's `shown`, so other dashboards can follow it too.

## 1.3.0
- **Updates in one press.** Home Control now comes from its own app repository on GitHub, so new versions show up in Home Assistant like any other app's: press Update (or turn on Auto update).
- **The dashboard card keeps itself up to date.** Every time the app starts it copies its card into Home Assistant's `www` folder and points your dashboards' resource at that version, adding the resource if there isn't one. No more copying the card or editing the resource after an update.
- **Moving in.** Installed next to the copy installed by hand, the new app offers to bring everything across in one press. It backs the old app up, copies rooms, schedules, boiler and settings, lighting groups, schedules and scenes, and Activity and history from that backup, stops the old app (and keeps it from starting again or showing in the sidebar), and takes over. Links on your dashboards that opened the old app now open this one. If anything goes wrong part-way, everything is put back as it was.
- The dashboard sensors now include `panel`, the app's address in Home Assistant, which the card uses to open the app.
- A new install with nothing set up yet doesn't write the dashboard sensors, so it can't cover up another copy of the app.
- Boiler run time on the dashboard: the heating card shows how long the boiler has run today and how many times it started ("Boiler resting · 1h 30m today, 2 runs"), the same figures as the app's Boiler today card.
- New `sensor.home_boiler_today`: minutes the boiler has run today, so Home Assistant keeps its history and daily statistics. `sensor.home_heating` also has `boiler_today_minutes`, `boiler_today` and `boiler_fires_today`.

## 1.2.0
- Switch and dim lights from your dashboard. On the Home Control card, each lighting group now has a power button and, where its lights dim, minus and plus (using the brightness step from Lighting settings). Switching on uses the level the group's schedule uses at that time of day, like the power button in the app. Tap a group's name, or the card's title, to open the app.
- `sensor.home_lighting` now lists each group's lights and sockets, and the level "on" means right now, so dashboards can switch them.

## 1.1.2
- Fixed a light that comes back on by itself after a scheduled off being taken for someone at the switch and left on until the next morning. Some Zigbee bulbs come back on at full brightness a good few seconds after being switched off, and Home Assistant only hears about it later. Now a light that comes back on within a minute of being switched off, with nobody behind it (no one in Home Assistant, no automation), is switched off again, and Activity says so and how long after. For Zigbee lights on ZHA, the app also checks the light again 20 and 50 seconds after switching it off.
- Fixed a slow fade being taken for someone at the switch: a report from part-way through a fade (say 30% on the way up to 40%) that arrives after the fade has finished is now recognised as the fade, not a person.
- The app's log (the Log tab) now has a line for every command sent to a light and for anything a light did by itself, to help work out what happened.

## 1.1.1
- The dashboard card always sizes itself to fit every room and group, so the last room can't be cut short on narrow or zoomed-out screens.

## 1.1.0
- Heating and lighting on your dashboards. The app now keeps three sensors up to date in Home Assistant: `sensor.home_heating` (the mode, the boiler, and every room's temperature, target and status), `binary_sensor.home_boiler` (on while the boiler is firing) and `sensor.home_lighting` (how many lights are on, and every group's level).
- The Home Control card draws them in the app's colours: rooms coloured by what they're aiming for, light groups in the colour of their light. Tap it to open the app. It's in the `dashboard` folder; see "Your dashboard" in the documentation.

## 1.0.0 — Home Control
Heating Control and Lighting Control are now one app, **Home**.

- A Heating / Lighting switch at the top of every page. Heating is unchanged and is still the first page, so dashboard links to `/local_heating_control` keep working. Open lighting directly with `/local_heating_control?section=lighting`.
- Lighting is everything from Lighting Control 0.2.4: groups of lights and sockets, dimming and warmth, schedules with sunrise/sunset times and fades, scenes (with Goodnight), movement and light-level sensors, seasons, the lived-in Away pattern and the 24-hour chart.
- **Bring them across**: one press copies groups, schedules, scenes and settings from the Lighting Control app. Lighting stays paused until you switch over, which stops the old app and changes nothing on your lights until each group's next scheduled change.
- **One Away for the house.** Away on either page sets both. "Away automatically" from phones (Heating → Settings) now switches the lights too, and still switches the lights while the heating is turned off for the summer.
- Home Assistant scripts using `lighting_control_scene` and `lighting_control_mode` keep working; the mode event now sets the heating's Away too.
- Fixed the heating not reconnecting after Home Assistant restarts if the first reconnection attempt failed (the same fix Lighting Control had in 0.2.1). Heating and lighting now share one connection that retries every few seconds and checks a quiet connection every 30 seconds.
- A small dot on the switch shows when the boiler is firing or lights are on in the other half.
- The Dashboard button on both pages uses the setting in Heating → Settings.

Earlier history: Heating Control 0.15.0 and Lighting Control 0.2.4.
