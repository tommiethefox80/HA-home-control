# Home Control

Heating, lighting, cameras, Wi-Fi and energy for the whole house in one panel. **Home** in the sidebar opens on Heating; the switch at the top (**Heating / Lighting**, and **Cameras**, **Wi-Fi** and **Energy** once they're turned on) flips between them. A small dot on another part of the switch means something's on over there (the boiler firing, or lights on).

- **Heating**: room-by-room schedules for Hive and Zigbee TRVs, with the boiler fired whenever a room needs heat. Works with Hive TRVs (through the Hive integration) and Zigbee TRVs (ZHA or Zigbee2MQTT), side by side. The boiler can be a Hive thermostat (`climate.*`) or a relay (`switch.*` / `input_boolean.*`).
- **Lighting**: lights and smart sockets in groups, with on/off, dimming and warmth schedules, scenes, and a lived-in Away pattern.
- **Cameras**: any camera Home Assistant knows about, with movement alerts and recording on schedules (off to start with; see Cameras below).
- **Wi-Fi**: UniFi access points, networks and who's connected, with the access points' lights off at night and networks on schedules (off to start with; see Wi-Fi below).
- **Energy**: electricity prices, today's cost, the car's charging and plans that run things at the cheapest time, from the Octopus Energy integration or Home Assistant's Energy dashboard (off to start with; see Energy below).
- **One Away** for everything, switched by hand or by people's phones.

The parts share one connection to Home Assistant and run independently, so a problem in one can't stop the others.

## Installing and updating

Home Control comes from its own app repository on GitHub, `https://github.com/tommiethefox80/ha-home-control`, so new versions show up in Home Assistant like any other app's.

1. Settings → Apps (or Add-ons) → **App store** → **⋮ → Repositories**, add `https://github.com/tommiethefox80/ha-home-control` and press **Add**.
2. Find **Home Control** in the store (under its own Home Control heading), press **Install**, then **Start**, then **Open web UI**. If you had the Home Control installed by hand, it offers to move everything across (below), and puts itself in the sidebar. Otherwise turn on **Show in sidebar** on the app's page.

**Updating:** when there's a new version, Home Assistant shows "Update available" under Settings and on the app's page. Press **Update**. Turn on **Auto update** on the app's page if you'd rather it updated by itself. The dashboard card updates with it (see "The Home Control card" below).

## Moving in from the Home Control installed by hand

Versions up to 1.2 were installed by copying a folder into `/addons` ("Local apps"). Home Assistant treats the copy from the repository as a different app, with its own data folder and its own address, so the first time you open it, it offers to bring everything across. One press of **Move everything here**:

1. Makes a backup of the old app (it stays in Settings → System → Backups).
2. Copies everything here from that backup: rooms, schedules, boiler and settings; lighting groups, schedules and scenes; and Activity and history.
3. Stops the old app, keeps it from starting with Home Assistant and takes it out of the sidebar.
4. Restarts this app with everything, and points the links on your dashboards that opened the old app (`/local_heating_control`) at this one. Dashboards kept in YAML files can't be changed by the app: it names them so you can change their links by hand.

It takes about a minute. Radiators go back to their own schedules for a moment while it switches over, as they do whenever the app restarts. If anything goes wrong part-way, it puts everything back as it was and says what happened. Once you're happy, uninstall the old Home Control from Settings → Apps.

This needs you to be signed in to Home Assistant as an administrator, and the backup to be kept on this device (if your backups go to a network drive by default, the move still keeps this one local).

## Bringing your lights across from Lighting Control

If the old Lighting Control app is installed, the Lighting page offers **Bring them across**. One press copies its groups, schedules, scenes and settings here. Then:

1. Lighting here starts **paused**: nothing is sent to your lights, so the two apps don't fight. Check the groups and schedules look right.
2. Press **Stop Lighting Control and start here**. That stops the old app, stops it starting again after a restart, and starts lighting here. Nothing changes on your lights at that moment: each group carries on as it is until its next scheduled change.
3. Once you're happy, uninstall Lighting Control from Home Assistant's settings.

This needs you to be signed in to Home Assistant as an administrator (it asks Home Assistant to read and stop the old app). If it can't, it says so: stop Lighting Control yourself in Home Assistant's settings and press **Start lighting here**, or add your groups again from Settings (starting from your Home Assistant areas is quick).

Lighting Control's own "Away automatically" setting isn't brought across, because Away is now shared (below). **Settings → Lighting → Getting started** lets you bring everything across again later, replacing what's here.

## Settings

**Settings** (the last tab in every part) is one menu for the whole app. **General**, at the top, has the settings for all of it; under that, each part that's on has its own group: **Heating**, **Lighting**, **Cameras** and **Wi-Fi**. On a computer or tablet the menu sits on the left with the page you picked beside it (the other parts' groups fold away until you open them); on a phone the menu is a list and each page opens on its own, with **All settings** to go back. Picking a page in another part opens that part.

Heating's settings are saved with **Save settings**; if you leave Heating's settings without pressing it, the changes are saved for you. Everywhere else, changes save as you make them.

**Times** (in schedules and settings): on a phone or tablet, tap one for your device's own time picker. On a computer, type it: "18:30", "1830", "6:30" or just "18" (the whole time is selected when you click it, so typing replaces it). The up and down arrow keys move it 5 minutes, or an hour with Shift. (The Home Assistant app on a Mac could crash opening its own time picker.)

### General

- **What it looks after.** A switch for **Heating**, **Lighting**, **Cameras** and **Wi-Fi** (the last two start off). Turn one off if something else looks after it (another heating app, Hue's own schedules, automations). Turning it off asks first, then:
  - Heating: radiators and the boiler are handed back to their own schedules, as when the app stops. Nothing is sent to them after that, and knobs turned by hand are left alone.
  - Lighting: lights and sockets stay as they are, and scenes or modes asked for by Home Assistant scripts are ignored.
  - Its pages and settings are hidden, and its dashboard sensors are removed from Home Assistant.
  - Everything you set up is kept. Turning it back on carries on where it left off; lights are left as they are until each group's next scheduled change.

  At least one part has to stay on. With only one on, the Heating / Lighting switch at the top shows just that part's name.
- **Away.** What Away does for the whole house (the rooms' temperature, the lived-in lights, what Wi-Fi switches off), and the people, wait and distance for switching to it from phone locations (below).
- **Dashboard button.** Where the Dashboard button at the top of every page goes.
- **Home Assistant entities.** Groups, rooms, scenes and Away as real Home Assistant entities, for Alexa, Google, automations and other dashboards (below).

## Away for the whole house

Away is one switch for the whole house: the heating, the lights and, if you choose, parts of the Wi-Fi.

- **Away on the Heating page** (by hand, until a date, automatically from phones, or from the button on the "everyone's out" phone alert) puts the lights on Away too. Coming back to Schedules brings both back.
- **Away on the Lighting page** puts the heating on Away too, and Schedules brings it back. Home Assistant scripts using `lighting_control_mode` do the same.
- **Heating switched Off** (say for the summer) is left alone: Away on the Lighting page then only changes the lights. While the heating is off, the same people, wait and distance settings still switch the lights to Away when everyone's out and back when someone's on the way home.

Everything about Away is set in **Settings → General → Away**:

- **Heating: rooms drop to** a temperature (12° to start with). A room can have its own instead: **Settings → Heating → Rooms → Edit → While away** (a spare room colder, say, or a room with a pet warmer). The Heating page says which: "Away at 12° (Bedroom 15°)".
- **Lights** stay off, except groups set to look lived in: they come on a little after sunset and go off around a time (23:00 to start with), at a brightness (70%), a bit differently each day. With **Dark mornings too** they also come on around a time you choose (06:30, say) and go off around sunrise, on mornings when it's still dark then: most of the autumn and winter, and never in summer, when the sun's up first. Each time varies a little from day to day, so it doesn't look set. Which groups look lived in, and a group's own times and brightness (including no mornings, or its own morning time), are set in the group: **Settings → Lighting → Groups → Edit → While away**.
- **Wi-Fi** (if it's on): which networks, access points and PoE ports are switched off while away, set on each in Wi-Fi's settings (see [Away for the Wi-Fi](#away-for-the-wi-fi)). The page lists them.
- **Away automatically**: the people, wait and distance for switching the house to Away from phone locations, and back. If the heating is turned off there, they still switch the lights (and the Wi-Fi).

## Schedules that learn from changes made by hand

When the same change keeps being made by hand at about the same time, Home Control suggests changing the schedule to match: the lounge turned up most evenings, the bedroom turned down on weekdays, the lounge lights switched off early every Friday. It watches every change it didn't make itself: a radiator turned on its knob or in the Hive app, a hold or boost here, a light switched at the wall, from Home Assistant or by Alexa or Google. Changes made by Home Assistant automations don't count: they already happen on a schedule of their own.

- **What counts as a pattern:** the same kind of change (up, down, on, off, dimmer, brighter), in the same room or group, within about half an hour, on 3 of the last 4 of a weekday ("Fridays"), 4 of the last 5 weekdays, 3 of the last 4 weekend days, or 6 of the last 7 days. Changes put back within 10 minutes, and anything during Away or with the heating off, don't count. Changes within two minutes of each other are one change (three presses of +).
- **What it suggests:** a concrete change to the schedule, on just those days. It moves a scheduled change earlier ("Start 21° at 17:00 instead of 17:30 on weekdays", "Turn off at 22:15 instead of 23:30 on Fridays"), puts right a scheduled change people keep undoing straight after ("Make the 17:00 change 20° instead of 18°"), or adds one ("Make it 18° from 21:30 until 22:00 on weekdays", with an end if the change was usually ended early or was a boost). It says why: "Lounge was turned up to 22° at about 20:00 on each of the last 4 Fridays."
- **Where:** at the top of the Heating page and the Lights page, with **Change the schedule**, **Not now** (asked again in a week if it keeps happening) and **Don't suggest this**. A change made shows there for two days, with **Undo**, and is written in Activity.
- **Each room and group decides** (Settings → Rooms → Edit, Settings → Lighting → Groups → Edit, **Changes made by hand**): **Suggest a schedule change** (the default), **Change the schedule automatically** (made straight away, said on the page and in Activity, with Undo), or **Leave the schedule alone**.
- It looks every night at 03:30, and a few minutes after each change. Heating starts from the last 30 days of Activity and lighting from its recent Activity, so suggestions can come straight away. Undoing a change stops it being suggested again for 30 days.

## Home Assistant entities (Alexa, Google, automations)

Settings → General → **Home Assistant entities** makes your lighting groups, heating rooms, scenes and Away into real entities in Home Assistant, so Alexa or Google ("Alexa, turn off the lounge lights", "Alexa, set the bedroom heating to 20"), automations, scripts and any dashboard can use them. Each does exactly what the same button in Home Control does.

| Entity | What it does |
|---|---|
| `light.home_control_<group>` (one for each lighting group) | On (at the level its schedule uses at this time of day), off, brightness and warmth, until the group's next scheduled change. Shows the group's state. |
| `climate.home_control_<room>` (one for each heating room) | A temperature holds until the room's next scheduled change. **Off** snoozes the room (at the frost temperature) until it's turned back on; **Heat** puts it back on its schedule. Shows the room's temperature, what it's aiming for and whether it's heating, and its humidity if it has a humidity sensor. |
| `scene.home_control_<scene>` | Runs a lighting scene. |
| `switch.home_control_away` | Away for the whole house; off goes back to the schedules. |
| `select.home_control_heating_mode` | Schedules, Manual, Away or Heating off. |

Each group and each room is a device in Home Assistant, named in full ("Lounge lights", "Lounge heating") and put in the area with the same name if there is one, so a room's lights and heating sit together there. A group whose name already says it's lights ("Christmas lights", "Bed lamp") keeps its name. Scenes are named just as they are here ("Film night"); Away and the heating mode are on a "Home Control" device ("Home Control Away"). Renaming a group or room here renames it in Home Assistant too. Choose which of these to make on the same page.

**It needs MQTT in Home Assistant**, which is how they're made (MQTT discovery): install the **Mosquitto broker** add-on (Settings → Add-ons → Add-on store), start it, and add the **MQTT** integration Home Assistant then offers under Settings → Devices & services. Home Control publishes through Home Assistant's own MQTT connection, so there's no broker address or password to enter here. The page says if MQTT isn't set up.

For **Alexa or Google** through Home Assistant Cloud: Settings → Voice assistants → **Expose**, tick the ones you want (new entities may already be exposed), then "Alexa, discover devices". With your own Alexa skill, add them to its filter. Your real lights and thermostats are still there too, so it's worth hiding the ones Alexa shouldn't use, or naming things so they can't be confused.

Deleting a group, room or scene removes its entity; turning the setting off removes them all. If Home Control is stopped, they show as unavailable. Renaming an entity, its ID or its device in Home Assistant is fine: it keeps working, and the page shows the IDs Home Assistant uses.

## Your dashboard

The app keeps these sensors up to date in Home Assistant, for dashboards, automations and history:

| Sensor | State | Attributes |
|---|---|---|
| `sensor.home_heating` | Schedules, Manual, Away or Off | `boiler` ("Boiler resting, next on about 22:05"), `boiler_on`, `boiler_next` and `boiler_next_rooms` (when it should next fire, and for which rooms), `boiler_until` (while it's on, about when it'll be done), `boiler_today` ("1h 30m"), `boiler_today_minutes`, `boiler_fires_today`, `mode_text`, `boost`, `attention`, and `rooms`: each room's `name`, `temp`, `target`, `calling`, `status`, `next` ("Next heat about 22:05"), `next_why` ("as it cools to 20.7°"), `next_heat` and `heating_until` (times), and for rooms with a humidity sensor `humidity` (%), `damp` (`fine`, `watch` or `mould`, from the last week) and `condensation` (true when the windows are likely running wet) |
| `binary_sensor.home_boiler` | on while the boiler is firing | |
| `sensor.home_boiler_today` | minutes the boiler has run today (resets at midnight; Home Assistant keeps daily statistics) | `fires`: how many times it started |
| `sensor.home_boiler_next` | when the boiler should next fire (a timestamp; unknown while it's on, or if nothing needs heat in the next 24 hours) | `rooms`, `reason` ("as it cools to 20.7°"), `on_until` (while it's on) |
| `sensor.home_lighting` | how many lights and sockets are on | `summary` ("3 lights on in Lounge and Kitchen"), `mode_text`, `paused`, `step`, and `groups`: each group's `name`, `on`, `level` ("45%"), `brightness`, `kelvin`, `status`, its `devices` and `turn_on` level for switching it from a dashboard, and `card` (show, season or hide) and `shown` (whether the card shows it today) |

Both `sensor.home_heating` and `sensor.home_lighting` also have `panel`: the app's address in Home Assistant, for buttons that open it.

Home Assistant forgets them when it restarts; the app writes them again as soon as it reconnects. A new install with nothing set up yet doesn't write them. Temperatures are written at most every 20 seconds; mode, boiler and light changes straight away.

### The Home Control card

A dashboard card that shows the heating or the lighting at a glance, in the app's colours.

- **Heating:** every room's temperature, what it's aiming for and why, when it next heats ("Next heat about 22:05", or "Heating until about 21:15"), and the boiler, with when it next fires and how long it has run today. Tap it to open the app. Add `next: false` to leave out the next-heat lines. Rooms with a humidity sensor show their humidity next to the temperature (in amber when they're damp or the windows will be wet); add `humidity: false` to leave it out.
- **Lighting:** every group, with a power button and, where its lights dim, minus and plus (in the brightness step from Lighting settings). With **Each light and socket** turned on for the dashboard card (Lighting settings), each one is listed under its group with its own switch and minus and plus; `devices: true` or `devices: false` on a card overrides that for that card. Switching on uses the level the group's schedule uses at that time of day. A change made here counts as a change in Home Assistant by whoever made it, so it lasts until the group's next scheduled change. Tap a group's name, or the title, to open the app.
- **Which groups it shows:** each group has a **Dashboard** setting (Lighting → Settings → Edit the group): **Show**, **Hide**, or, for a group with a season, show only between its dates (Christmas lights only in December, say). Hidden groups still follow their schedules and are all still in the app.

The app looks after the card itself. Every time it starts it copies the card into Home Assistant's `www` folder and points your dashboards' resource at that version (`/local/home-control-card.js?v=1.3.0`), adding the resource if there isn't one. So after an update, a refresh of the page brings the new card. (If the `www` folder didn't exist before, restart Home Assistant once so it serves it. If your dashboards' resources are set in YAML, add `/local/home-control-card.js?v=` plus the version there yourself.)

Add the cards:

```yaml
type: custom:home-control-card
show: heating
```

```yaml
type: custom:home-control-card
show: lighting
```

The card opens the app wherever it is: the app writes its own address into the sensors (the `panel` attribute). Add `panel: /some_path` to a card to send it somewhere else.

## Opening from a dashboard

The Dashboard button at the top of either page goes back to the dashboard set in **Settings → General → Dashboard button**.

To open Home from a dashboard, use the app's address. It's `/` followed by the app's name in Home Assistant, which is in the address bar when Home is open (for example `/bea84e52_home_control`), and it's shown in **Lighting → Settings → Getting started**:

```yaml
type: button
name: Heating
icon: mdi:radiator
tap_action:
  action: navigate
  navigation_path: /bea84e52_home_control
```

To open straight onto Lighting, add `?section=lighting`:

```yaml
type: button
name: Lighting
icon: mdi:lightbulb-group
tap_action:
  action: navigate
  navigation_path: /bea84e52_home_control?section=lighting
```

Moving in from the Home Control installed by hand points buttons that opened `/local_heating_control` here by itself.

# Heating

## How it works

Every 30 seconds, and whenever a valve or thermometer changes:

1. Each room's **target** is worked out, in this order of priority:
   - **Off** mode: frost protection temperature
   - a **boost**, **hold**, or a change someone made **on the radiator**
   - **Away** mode: the room's Away temperature (its own, or the house's)
   - the room's **schedule**
2. Every TRV in the room is set to that target (only when it differs, and spaced out so Hive's cloud API isn't hammered).
3. A room **calls for heat** when it falls 0.3° (configurable) below target, and stops when it reaches target, or a set amount below it if you use **Stop heating this far below target** to let the radiators' leftover heat finish the job. A room that stops early waits while it's still warming from that leftover heat; as soon as it stops rising (or if it wasn't heated at all) it starts again at the usual 0.3° below target. How early it stops depends on the heat-up: the full amount after a long heat-up from cold, less for a short top-up (whose radiator has less heat left in it), and always at least 0.2° above where it started. A room below its target that isn't heating says when it will, on its card ("Heats again below 17.9°"), on its own page (with why), and on the dashboard card.

   A room whose radiator is **always open** (no TRV, usually the one with the boiler thermostat) gets heat whenever the boiler runs for any room. Home Control works this out for a room with no TRV of its own (or set it under the room's **Radiator valves**), counts that heat separately on its card ("heated twice with other rooms") and in Insights, and keeps it out of what the room learns.
4. If any room is calling, the **boiler fires**. With a Hive thermostat this means setting it to 30° in manual mode; when every room is satisfied it goes back to 7°. Minimum run and rest times (**Settings → Heating → Boiler**, 5 and 3 minutes to start with) stop it switching on and off for a minute at a time. If a room is warm before the boiler has run its minimum, that room's radiators stay open until it has, so the heat goes into the room it came on for.

The room temperature comes from the TRVs' own readings, or from a separate thermometer if you pick one (more accurate: a TRV sits next to a hot radiator).

### Stopping early, and learning each radiator

Radiators keep giving off heat after they shut off, so a room can carry on warming past its target. Each room has a **Stop heating early** setting (Settings → Rooms → Edit):

- **Learn automatically** (the default): after every heat-up the app watches how far the room keeps rising, then nudges that room's stop point. If it overshot, it stops earlier next time; if it fell short, it stops later. Changes are small (at most 0.3° per heat-up, never more than 1.5° early), so one odd day can't throw it out, and most rooms settle within a few heat-ups. Only the radiators' leftover heat counts: a rise of more than the room rose while heating, faster than it warmed while heating, or more than an hour after the heat went off (a shower, people in the room, the sun) is ignored, and a short top-up only ever teaches it to stop less early. The room's settings show what it has learned and the last few heat-ups, with **Forget and relearn** if you move furniture or change a radiator.
- **Fixed %**: always stop a set percentage below the target (2% of 21° is about 0.4°). After a heat-up it suggests a percentage based on how far the room actually rose.
- **House setting**: use the single value under Settings → Heating → Temperatures.

Whichever you pick, it's the most a room stops early: a short top-up stops less early (see above). When a room stops calling early, its valves are turned down too, so they close even if the boiler is still firing for another room. When the room needs heat again, they go back up to the target.

### When each room heats next

Every room card says when the room should next need heat, and so when the boiler should next fire for it: "Next heat about 22:05, once it's cooled to 20.7°", "Next heat about 05:50, to be 20° by 06:30", or while it's heating, "Heating until about 21:15". Its mini graph carries on from now as a dashed line, with a dot where it should start heating (or be warm). **Next heat**, beside the rooms, has the next time the boiler should fire and for which room (while it's on, **Boiler on until**). Tap a room for how it was worked out.

It's worked out from:
- how fast the room loses heat (measured from the last week, as in [Insights](#insights); a room still being measured goes by the house's other rooms), and the weather forecast from your weather entity (the outside reading now, easing into the forecast). A room cools faster the colder it is outside;
- the room's targets as they'll be: its schedule, a hold or boost running out, Away ending;
- the same rules the app heats by: a room starts heating once it's below its target by the start gap, earlier for a scheduled rise if it warms early, and the radiators' leftover heat holds a room up for a while after it stops;
- for a room heating now, how fast it's learned it warms.

It's a prediction: sun, cooking, people and doors move it, so it says "about". It looks a day ahead, and is worked out again every minute or so.

The predictions are checked: when a room's next heat is an hour away, and again at 15 minutes, the prediction is kept and later compared with when the room really started heating. **Insights → How good the predictions are** shows, for each room, how close they've been, which way they tend to be out, and any that didn't happen. If a room keeps starting earlier or later than predicted (it really cools faster or slower than measured), its predictions are corrected for it once it has three heat-ups to go on. Heat-ups someone asked for (a boost or a hold), and rooms started early with another room, aren't counted.

### Stop early before a drop

Off to start with: turn it on in **Settings → Heating → Starting and stopping**. When a room's temperature is about to go down (20° until 22:30, then 16°, say), it stops heating a little early and lets the radiators' leftover heat carry it to the drop. How early depends on how fast the room loses heat and how cold it is outside: as early as it can go while falling no more than half a degree by the drop (and at most an hour; both can be changed). A room that holds its heat well eases off earlier than one that doesn't. The room shows "Easing off early for 16° at 22:30", and Activity notes each time it stopped a room heating early. The settings page shows how early each room would stop at its next drop. A room has to have its heat loss measured first (it usually is from the first day).

### Fire rooms together

Off to start with: turn it on in **Settings → Heating → Starting and stopping**. While the boiler is on for one room, any room the app expects to need heat within the next 30 minutes (from [When each room heats next](#when-each-room-heats-next)) starts now as well, so the boiler runs once instead of starting again soon after. Fewer, longer runs use less gas and are easier on the boiler. A room joins in only if it's below the point it would stop at, so it's never pushed past its target, and not while it's held off (paused for an open window, say); one that was going to warm early for a scheduled rise starts warming now. It then carries on until it reaches its stop point, like any other heat-up. Its card says "Heating with Bedroom so the boiler runs once", and Activity notes it.

### Warm by the scheduled time

Each room learns how quickly it warms (degrees per hour) from every heat-up of 20 minutes or more, and how cold it was outside at the time. Before a scheduled rise, the app works out how long the room needs, allowing for tonight's outside temperature, and starts that much early, so the room is at the new temperature by the scheduled time instead of only starting to warm then. The room shows "Warming early to reach 20.5° by 16:30" while it does. Once it has started, it carries on until the scheduled time (or until it's warm), even if the room warms faster than expected. Turn it off or limit how early it can start (2 hours by default) in **Settings → Heating → Starting and stopping**. A room's learned speed is shown in its settings.

### Open windows

If a room drops sharply (1° within 10 minutes by default), it's probably a window or door. The room's valves go to frost protection for 20 minutes, the room shows "Window open? Heating paused", and an optional phone alert can tell you. Press **Window's closed, resume heating** in the room to carry on straight away. Adjust or turn off in **Settings → Heating → Open windows**. Hive valves report every few minutes, so very short draughts may be missed; Zigbee valves and room thermometers catch them sooner.

### Away automatically

With **Away automatically** on (**Settings → General → Away**), the app watches the people you tick (Home Assistant "person" entities, which use the location from the Home Assistant app on each phone). When everyone has been out for 15 minutes, the house switches to Away: the heating, the lights and anything chosen in the Wi-Fi. When anyone is home or within 2 miles, it switches back to Schedules so the house is warming as they arrive. A mode you pick by hand always wins: if you choose Schedules while everyone is out, it stays on Schedules until someone has been home. See [Away for the whole house](#away-for-the-whole-house).

### Needs attention

A card above the rooms appears only when something needs looking at:

- a room that has been calling for heat for over an hour without warming (a cold radiator, an airlock, or a stuck valve);
- a radiator valve that's offline, or whose battery is at 20% or less;
- a room thermometer that's stopped reporting (see [A thermometer that stops reporting](#a-thermometer-that-stops-reporting));
- a room going by its radiator valves when they read a degree or more off a thermometer that's in the room (see [Radiator valves against the room's thermometer](#radiator-valves-against-the-rooms-thermometer)), with a link to choose the room's thermometer, or Dismiss;
- the boiler control being offline, or the boiler not reporting that it's heating 10 minutes after being asked;
- **Hive (or whichever integration your radiators and boiler use) not working in Home Assistant** (see below), first, with a button to open it in Home Assistant.

### When Hive stops working in Home Assistant

Home Control changes your radiators and boiler through their integration in Home Assistant (Hive, say). If that stops working, Home Control can't see or change them, and they stay as they were. So it checks every 30 seconds and says when the integration:

- **failed to set up** (as when Hive changed its login page in October 2026, until Home Assistant 2026.10.3), within about a minute;
- **needs signing in again**, within about a minute;
- **can't connect and keeps retrying** for 10 minutes (it does that briefly while Home Assistant starts);
- **is turned off**, or isn't running, in Home Assistant;
- **is running, but every one of its devices has been unavailable for 15 minutes** (its servers or its hub down).

It's shown first under Needs attention, here and on the dashboard card, instead of each device's own "offline" notice, saying what to do (for Hive: put the thermostat and radiators back on Schedule in the Hive app meanwhile) with a button to open the integration in Home Assistant. It's also shown in **Home Assistant's notifications** (the bell, on unless you turn it off), and sent to a phone if you choose one (**Settings → Heating → Phone alerts → When Hive stops working in Home Assistant**). When it's working again, the notice and the notification clear themselves, the phone is told, and Home Control takes the radiators and boiler back over. Each step is in Activity.

While the boiler can't be reached, nothing can fire it, so Home Control doesn't count it as running: the top of the Heating page says **Boiler control offline**, a room that wants heat says **Can't heat** (instead of Heating), and that time isn't added to the boiler's or the rooms' heating time in Today, the room cards or Insights, or learned from. The dashboard card and `binary_sensor.home_boiler` show it as unavailable rather than on. It doesn't try to switch the boiler meanwhile; as soon as it can be reached, rooms that still want heat start again.

Before 1.14.2 a room calling for heat during an outage was counted as heating. Once, after updating, Home Control finds when the boiler couldn't be reached in Home Assistant's history (the last 10 days) and takes that time back out of the rooms' records, noted in Activity. The boiler's own time comes from that history, so it's right too.

### A thermometer that stops reporting

A battery thermometer that drops off its network (a Zigbee sensor that's lost its connection, say) keeps showing its last reading in Home Assistant, which only marks it offline hours later (ZHA waits six hours). A room going by that reading could heat all evening: stuck at 18.4° with a 19° target, it never warms up as far as Home Control can tell.

So Home Control watches when each room's thermometer last reported. Home Assistant keeps that as *last reported*, which a report of the same reading updates too (the app reads it through Home Assistant's REST API, as the live connection only says when a reading changes). A thermometer counts as stopped:

- when it's offline (unavailable) in Home Assistant for three minutes or more;
- when it hasn't reported for an hour and a half (Settings → Heating → How it behaves → **When a room thermometer stops reporting**; many thermometers only report when the reading changes, with a check-in about once an hour, so not much less than an hour);
- while the room's heating, sooner: after half an hour with nothing from it while the room's radiators have warmed 1.5° by their own readings.

Meanwhile the room goes by its radiators' own readings (the default; they read a little warm, being next to the radiator, so it heats a little less), or has its heating turned off (frost protection) if you choose that in the same place. A room with no readings from its radiators has its heating turned off either way. It's under **Needs attention** (and on the dashboard card), on the room's card, on its page (with what to check, and a link to choose another thermometer), in Activity, and in Home Assistant's notifications (turn that off, or turn on a phone alert, in Settings → Heating → Phone alerts). Nothing is learned from the radiators' readings meanwhile, and open-window detection waits.

As soon as the thermometer reports again, the room goes back to it, and the notification clears. To get one reporting again, press its button to wake it; for Zigbee, *Last seen* on its device page in Home Assistant says when it was last heard. A battery sensor talks through a nearby mains-powered Zigbee device (a plug or bulb), so one losing power (a bulb switched off at the wall) can cut it off.

### Radiator valves against the room's thermometer

A radiator valve measures right beside its radiator, so it often reads colder than the room while the radiator's off (a cold window or floor beside it) and warmer while it's hot. A room that goes by its valves can then be kept a degree or two warmer than its schedule, and heat at night when it's already warm, without anyone knowing.

So Home Control compares them with a thermometer in the room: the room's own, or, for a room going by its valves, a temperature sensor that seems to be in it by name (one sharing a word with the room's or its valves' names, like "Heidi And Annie's Temp Monitor" for "Heidi & Annie Room"; not outside, a car's, a computer's or a network device's). Every 10 minutes, once the room's radiator has been off for 45 minutes, it notes the difference. After three hours of that over at least half a day (from the last week), the room's page and **Insights → Radiator valves against the room's thermometer** say how far off the valves read. A room going by valves that read a degree or more off is under **Needs attention**, with a link to choose its thermometer (or Dismiss, to leave it going by its valves).

For a room going by its thermometer, the difference is used if the thermometer stops reporting: the room then goes by its valves with that allowed for, so a valve that reads 2° low doesn't have the room heated 2° warmer meanwhile.

### Changes made on a radiator

If someone turns a TRV or changes it in the Hive app, the room holds that temperature until its next scheduled change, then goes back to the schedule. Turn this off in **Settings → Heating → How it behaves** if you'd rather the schedule always wins.

### Back to schedule

Whenever a room is boosted, held, or was changed on the radiator, its card shows **Back to schedule**. One tap drops the change and the room follows its schedule straight away, without waiting for the boost or hold to run out. The same button is at the top of the room's details, showing the temperature it will go back to. If the house is in Away, it says **Back to Away** and returns the room to the away temperature. A room taken out of a house boost this way leaves the boost; the other rooms carry on.

### When the add-on stops

On a clean stop (update, restart, uninstall) the add-on puts Hive devices back into Hive's own schedule mode, so the thermostat is never left stuck at 30°. Zigbee valves without a schedule mode keep their last temperature. If the whole machine loses power, devices keep their last setting until it's back. Lights and sockets are always left exactly as they are; if a scheduled change was missed while the app was stopped, it catches up on start.

## Manual

**Manual**, next to Schedules, Away and Off, leaves every room at the temperature it has now and ignores the schedules until someone changes a room: with − / + on its card, on its radiator, or from Home Assistant. A change made in Manual stays until the next change (there's no "until the next scheduled time"). Switching from Away or Off, each room starts at its own temperature for now (its schedule's, or a hold), not Away's or frost protection's.

Back on **Schedules**, each room keeps its Manual temperature until its next scheduled change, then follows its schedule. The card says "Kept at 21° from Manual until 22:00, then its schedule", and **Back to schedule** goes to the schedule straight away. Warming early for that next change still happens.

**One room:** tap the room's name and use the **Schedule / Manual** switch at the top. A room in its own Manual shows "Manual, kept at 21°" with **Back to schedule** on its card, and stays in Manual when the house goes to Away or Off and back (Away comes first while it lasts). While the whole house is in Manual, switching a room to **Schedule** keeps just that room on its schedule, until the house's mode changes.

Boost and Snooze work as usual on top of Manual and hand back to the Manual temperature afterwards. A house boost does too. Open-window pauses and a thermometer that stops reporting still apply. Away automatically doesn't switch the house to Away while it's in Manual, and changes made in Manual aren't used to suggest schedule changes.

## Snooze a room

To stop heating a room for a while, say a spare room nobody's using, tap the room's name and choose **Snooze**. Pick how long (2 hours, 6 hours, 1 day, 2 days, 1 week, or any number of hours or days up to 90 days), or **Until I turn it back on**. The room ignores its schedule and is kept at the frost protection temperature (7° unless you've changed it), or whatever you set under **Keep it at**.

The card shows "Snoozed at 7° until Wed 19:00" and a **Back to schedule** button that ends the snooze. Switching the house to Away, Off and back doesn't end a snooze. If someone boosts the room, holds it with − / +, or turns its radiator, that works as normal and the room goes back to its snooze afterwards ("…, then snoozed again"). **Boost** for the whole house leaves snoozed rooms unticked. Snoozed rooms don't send open-window alerts, since they're meant to cool down.

## Boost the house

The **Boost** button next to Schedules, Manual, Away and Off warms several rooms at once for a while. It opens with the temperature and length from **Settings → Heating → Temperatures** (22° and 30 minutes to start with) and every room ticked. Untick any rooms you want left alone, adjust the temperature or length, and press **Boost**.

While it runs, the button shows the time left. When it ends, or when you press **Stop boost**, each room goes back to exactly what it was doing before: its schedule, or a hold or boost it already had if that hasn't run out. Changing the whole-house mode cancels a boost, and you can't boost while the heating is Off. If someone turns a radiator by hand during a boost, that room keeps their setting instead.

## Today, gas and outside

Each room's card has a small graph of today: the room's temperature since midnight, with orange shading where that room was calling for heat, plus how many times it fired and for how long ("Fired 3 times · 2h 10m today") and the day's low and high. It sits right above the schedule strip on the same 00:00–24:00 scale, so you can see the room warming during each scheduled period. Tap or hover for the exact time and temperature. On a phone, touch and hold the graph, or drag along it, to move along the day; the reading stays a few seconds after you lift your finger. (The same works on every chart in the app.) The Boiler card shows how many times the boiler itself fired today.

Turn the graph and the fired count on or off in **Settings → Heating → Room cards** (for everyone in the house). With only the count on, cards show just the "Fired…" line.

The heating shading and the fired count are recorded by the add-on, so on the day you first install it they only cover the time since then, and the card says so ("Fired twice since 18:10"). The total time and the temperatures are there straight away.

Under the rooms is a chart of the heating, the last 24 hours to start with. Pick a room for its temperature, target and outside, with shading where it heated (as on its card), or **All rooms** to compare them. Tap or hover for exact values, or switch to a table.

**How far back**: the list above the chart has the last 6 or 12 hours, 24 hours, 2, 3, 7, 14, 30 or 90 days, the last year, or **Choose dates…** for any From and To. Above the chart it says how long the room heated over that time and its average temperature, the boiler's hours and the outside average. A room's own page has **Its heating history**, which brings this chart up for that room.

- Up to 3½ days within Home Assistant's own history (10 days) is drawn straight from it, every 5 to 15 minutes, with each heat-up as it happened.
- Longer is drawn from Home Control's own record: every half hour, each room's average temperature and target and the minutes it heated, the outside average and the boiler's minutes. It's drawn every 30 minutes for a week, every hour for two weeks, every 3 hours for a month, every 6 hours for 3 months and daily for a year. The first time, the last 10 days are filled in from Home Assistant's history, and after the app's been stopped, the gap. It's kept as long as the daily totals (Settings → Heating → History, 400 days to start with), about 1.5 MB a year for eight rooms.
- Before that record starts, two weeks or more are drawn in days, from each day's totals (average temperature and how long it heated); shorter ranges start where the record does, and the chart says so.
- Heat-ups are shown as they happened for as long as the room detail is kept (7 days to start with, up to 90); before that, as the minutes heated in each point. Beside it are today's gas cost (with yesterday's), how long the boiler has run today, and the outside temperature, with the day's low and high and a small graph of the last 24 hours (a faint line at midnight; tap or hover for the time and temperature).

**All rooms** (the first choice above the chart, and where it starts) puts every room on one chart, one coloured line each, so you can compare them. Pick what to show:

- **Temperature** (the default): how warm each room actually was.
- **Target**: what each room was aiming for. Rooms sharing a target are drawn just apart so none hide.
- **vs target**: how far above or below its target each room was. A room that sits well below 0° for long spells is struggling to warm.
- **Humidity**, when any room has a humidity sensor: each of those rooms' humidity.

A room with a humidity sensor has **Temperature** and **Humidity** above its chart. Humidity shows the room's humidity, and how humid the air was against its coldest spots (see [Humidity and damp](#humidity-and-damp)), with a line at 80%. The tooltip and the table have both, and the line above the chart has its average.

Under the All rooms chart, **Calling for heat** has a lane per room, in the same colours, marking when each room asked for heat. The boiler shading runs down through the lanes, so you can see which room set it off. Tap or hover inside a firing period and the readout says what fired the boiler and why, for example "Fired by Lounge (schedule) · then Kitchen (boost)". Rooms that were calling at that moment are marked in the list. The reasons are schedule, warming early, boost, hold, changed on the radiator, away and snooze. The table view's Boiler column says the same. Reasons are recorded from this version on; earlier heat-ups show without one.

Tap a room's name under the chart to pick it out (tap again to show all). Tap or hover for every room's value at that time, listed warmest first. Your choice of room and measure is remembered on each device.

Room temperatures and boiler runs come from Home Assistant's history, so the chart fills in straight away. Targets are recorded by the add-on from when it's installed; before that the chart shows the schedule. Your choice of range is remembered on each device.

Pick the gas cost sensor and the outside temperature in **Settings → Heating → Gas cost and outside**, or leave them on **Find automatically**. Any sensor that counts today's cost and resets at midnight works, such as Octopus Energy's "Current Accumulative Cost Gas". For outside, use a weather entity or an outdoor thermometer. Found automatically, it's an outdoor thermometer that's reading now (never a car's own outside temperature, which is wherever the car is), else a weather entity.

## Humidity and damp

Most room thermometers measure humidity too. When a room's thermometer (Settings → Heating → Rooms → Edit → Room thermometer) has a humidity sensor on the same device, or one named the same way (`sensor.lounge_temperature` and `sensor.lounge_humidity`), Home Control uses it. Without a thermometer, a radiator that reports humidity itself is used. Under **Humidity** in the room's settings you can pick another sensor, or **Don't show humidity**.

- **The room card** shows it under the temperature ("62% humidity"), flagged **Damp** when its coldest spots have been damp enough for mould over the last week, or **Condensation** when the windows are likely running wet now.
- **The room's page** has a Humidity section: the humidity now (under 40% dry, 40 to 60% comfortable, up to 70% humid, then very humid) and its dew point, how humid the air is against the coldest bits of wall right now, whether to expect condensation on the windows, and the last week: its average, its coldest spots' average and how long they were over 80%. When it's damp, what to do about it. The list of devices shows the thermometer, with its temperature and humidity, above the radiators' own readings.
- **Insights → Damp and condensation** compares the rooms over the last week.
- **The History chart** has the humidity (above), and the dashboard card shows it beside each room's temperature.

**Why the coldest spots.** Mould doesn't go by the room's humidity but by how humid the air is right against a surface, and the same air is more humid where it's colder. The coldest bits of an outside wall (corners, round the windows, behind wardrobes) are colder than the room, and colder still on a cold night, so a room at 18° and 60% is fine on a mild day but about 80% humid at its corners when it's 0° outside. Mould grows where that stays at 80% or more (the measure in BS 5250 and BS EN ISO 13788). Those spots are taken as three quarters of the way from the outside temperature to the room's (BRE's figure for the least a sound wall should manage; walls in older houses can be colder), and the glass of older double glazing at 0.65.

Over the last week (it needs a day and a half of figures, kept every half hour with the History chart's):

- **Mould risk**: the coldest spots averaged 80% or more.
- **Damp at times**: they averaged 70% or more, or were over 80% for four hours or more a day (often overnight, when the room is cooler).
- Otherwise there's no damp to worry about.

Without an outside temperature it goes by the room's own humidity (70% or more on average for mould risk, 60% for damp at times).

**What helps**, roughly in order: open the window wide for 10 to 15 minutes, best in the morning (a short blast loses less heat than a window on the latch all day); keep the door shut and the extractor on when showering or cooking; dry washing outside or in a tumble dryer; a dehumidifier; and a gap between furniture and outside walls. Keeping the room warmer helps too: the room's page says how much a degree would bring its coldest spots down.

When updating, the last 10 days of each room's humidity are filled in from Home Assistant's history, so the week's figures are there straight away.

## Insights

**Gas this winter**, at the top, compares this winter's gas with last winter's at the same outside temperatures, from the gas meter in Home Assistant's **Energy dashboard** (Settings → Dashboards → Energy → Gas consumption) and the outside temperature's statistics:

- **This winter so far** (since 1 October), the **last 4 weeks** and the **last 7 days**: the gas used and roughly what it cost at today's price, and how that compares with last winter at the same temperatures: "about the same" within 5% (the weather and who's home move it that much), or how much less or more.
- A chart of the last 8 weeks, each beside what last winter would have used for that week's weather (or as a table).
- **Hot water and cooking**: what a summer day uses, the part of the gas that isn't heating.
- **An hour of the boiler**: the gas (and money) an hour of firing burns, from the last 30 days.
- **Last winter**, October to April, in total.
- **Each room's share of the heating** over the last 7 days: each day's gas beyond hot water and cooking, shared by how long each room asked for heat.

How it compares: last winter's heating days (under 12° outside, with the heating on) give how much gas a day takes for how cold it is, as a straight line (so much a day, plus so much for each degree the day averages below 15.5°). This winter's heating days are set against that line, so a colder week doesn't look like a worse one. Away days (and the two after) aren't counted, nor days using hardly any gas. It needs a month of last winter's readings; Octopus Energy's figures arrive a day or so late. The outside temperature needs a history: a temperature sensor, or a weather service with its own temperature sensor (OpenWeatherMap has one; Met.no doesn't), chosen in **Settings → Heating → Gas cost and outside** or found automatically.

The rest of the tab shows the last 30 days:

- **Gas, last 7 days**, compared with the 7 days before.
- **Gas cost per day** as a bar chart. Costs come from Home Assistant's long-term statistics, so the history is there from the day you install.
- **Cost per cold degree.** A day's cold degrees are how far its average outside temperature fell below 15.5°. Dividing the cost by them takes the weather out, so a cold week doesn't look like a bad week. Weather entities only keep about 10 days of history, so this fills in over time (an outdoor thermometer sensor gives the full 30 days).
- **Boiler hours**, compared week to week once both weeks are recorded.
- **Damp and condensation**: for rooms with a humidity sensor, see [Humidity and damp](#humidity-and-damp).
- **Radiator valves against the room's thermometer**: how far each room's valves read off its thermometer with the radiator off, see [Radiator valves against the room's thermometer](#radiator-valves-against-the-rooms-thermometer).
- **Rooms compared**: how fast each room warms, how much it overshoots, how early it now stops, how long it spent heating over the last week, and its average temperature. Useful for spotting a radiator that needs bleeding.
- **How good the predictions are**: see [When each room heats next](#when-each-room-heats-next).
- **How each room holds its heat**, from the last week of room, outside and boiler history in Home Assistant (so it has figures from the first day):
  - **Warms up**: how fast the room heats on a milder day and on a colder one (e.g. "2.1°/h at 12°, 1.3°/h at 4° outside"). Needs a few heat-ups on days at least 3° apart.
  - **Cools, 10° colder outside**: how fast it loses heat when it's 10° colder outside than the room, and how fast a 20° room cools on a 0° day. Only stretches with no heat at all count: not calling, the boiler off, and at least 45 minutes after its last heat so the radiator has cooled. A stretch ends if something else warms the room (sun, cooking, people).
  - **20° → 17° on a 5° night**: how long the room keeps its warmth once the heating's off.
  - **Heating per cold degree**: minutes of heating a day for each cold degree, over whole days. Lower means the room needs less heat for the weather. An always-open radiator counts the boiler's time for other rooms too.
  - **Holds heat**: well, about average or loses heat quickly, against the house's other rooms.
  - Callouts name the room that holds its heat best, the one that loses it fastest (worth checking for draughts, a window or trickle vent left open, or a radiator too small for the room), and the one cold days slow most.

  Cooling follows Newton's law: each hour a room loses a fixed share of the gap between it and outside, so it cools faster on colder nights. That share is what's measured, and the figures above all come from it. It needs an outside temperature (Settings) and two or more stretches with the heating off; overnight is ideal.

Comparisons only appear when both weeks have enough recorded days; otherwise the card says what's missing.

## Losing heat faster than usual

Every half hour the app works out each room's heat loss for each day (from its stretches with no heat, as in Insights) and keeps it for 60 days. If a room's last two days are 40% or more faster than its usual (its earlier days that were as cold, over the two months before), with each of the two days at least half that on its own, it's worth a look: usually a window or trickle vent left open, or a new draught. It shows under **Needs attention**, in Insights ("45%+ faster lately"), and, if you turn it on, as a phone alert (Settings → Heating → Phone alerts, where the 40% can be changed). It needs at least four earlier days to compare with, and tells you once, then not again for three days.

**The weather is allowed for**, so a change in the weather doesn't set it off:

- Heat loss is measured against the gap between the room and outside, and the outside temperature usually comes from a weather service, which can be a degree or two out at your walls. On a mild day the room may be only a few degrees warmer than outside, and then that error can make it look twice as leaky as it is. So only stretches at least 5° above outside count, and the last two days have to be faster **even if the outside reading was 2° out**: the percentage shown is the least it could be.
- Wind really does make a room lose heat faster (draughts), but that isn't something to fix. When the outside temperature comes from a weather entity, how windy it was is kept too, and the last two days are compared with the room's own days that were about as windy. If it's been windier than any day it can compare with, it isn't compared at all.
- A cold spell makes every room *look* leakier with nothing wrong. Heat loss is measured from the air, but most of a room's warmth is in its walls, floor and furniture. On a cold day they sit cooler under the heated air, so once the radiators go off the air falls into them faster; and the colder it is, the more the heating runs, so the stretches with no heat come sooner after it. The same room can read a quarter faster in mid-November than in mid-October, and two-thirds faster in a cold snap. So the last two days are only compared with the room's own days that were as cold or colder. Until a room has had four of those (the first cold spell of the winter), it isn't compared, and Insights says so.

**Away isn't counted.** A house left on Away isn't in its usual state: the rooms sit at the Away temperature and the walls and floors cool right down with them. Short bursts of heat to keep a room at 12° warm the air, which then drops quickly back into the cold walls; and for a day or two after you're back, a room that's been warmed up loses heat fast in the same way while its walls catch up. Measured like an ordinary night, that can look like a room losing heat three or four times faster than usual. So the time the house was on Away (or had the heating off), and the two days after, is left out: of these checks, of how fast each room cools in Insights, and of the predictions of when each room next needs heat. Checking starts again two days after you're back, and Insights says so.

**It clears itself** once the room is back to its usual, which, as it goes by the last two days, is usually a day or two after the cause has gone (or the weather settles). Or press **Dismiss** under the notice: it stays hidden until the room is back to normal, and comes back only if it starts losing heat faster again after that. Insights still shows it, marked as dismissed.

## Phone alerts

In **Settings → Heating → Phone alerts** you can have Home Assistant notify a device when the heating comes on, when it goes off, when a window looks open, when a room loses heat faster than usual, when a room's thermometer stops reporting (and when it's back), and when Hive stops working in Home Assistant (and again when it's working). Each alert has its own switch and its own device, chosen from your `notify` services: a phone running the Home Assistant app (`notify.mobile_app_…`), or a notify group to reach several devices at once. **Send test** sends a sample straight away.

The "on" alert names the rooms that fired the boiler and their temperatures. The "off" alert says how long the boiler ran. Alerts replace each other on the phone rather than stacking up. They follow the boiler's minimum run and rest times, so a boiler that cycles a lot will send a lot of alerts.

### The heating comes on with everyone out

**When the heating comes on with everyone out** asks the phones you tick (with the Home Assistant app) whether to turn it off, with three buttons:

- **Off for 2 hours** (or the time you choose: 1 to 8 hours): Away until then, then back to the schedules.
- **Off until we're back**: Away until someone's home.
- **Off until we're nearly home**: Away until someone's within the distance set in Settings → General → Away (2 miles to start with).

Off means Away: every room at the Away temperature, so the house doesn't get too cold, and the lights on Away too, as with Away anywhere. The phones are told what was done, and the alert is replaced so it can't be pressed twice. Ignoring it leaves the heating as it is.

"Everyone" is the people chosen in Away automatically (everyone with a person in Home Assistant if none are chosen). It asks once while everyone's out (again after someone's been home), and not when someone's on their way home (within that distance), nor when only boosts or holds someone set are heating. With **Away automatically** on, the heating goes to Away by itself once everyone's been out for its wait, so this only asks if that's been overruled (Schedules picked by hand while everyone's out). Pressing a button on an older alert, or on **Send test**, changes nothing.

## Child locks

If a TRV has a child lock entity in Home Assistant (ZHA and Zigbee2MQTT usually create one), a **Child lock** switch appears next to it in the room's details, and **Settings → Heating → Rooms** can lock or unlock them all at once. Locked valves ignore their own buttons and dial, but the add-on can still set them.

## Setup

1. Open **Home** in the sidebar (it opens on Heating), go to **Settings** (the Heating group).
2. Under **Boiler**, pick your Hive thermostat (usually `climate.heating`, or `climate.<zone>_heating`).
3. Under **Rooms**, add each room, tick its TRVs, and optionally pick a room thermometer.
4. Go to **Schedules** and set each room's week. New rooms start with a typical weekday and weekend pattern.

### Before you switch on: disable your old heating automations

Your existing automations that turn the Hive thermostat up when a TRV calls for heat will fight this add-on. Disable them (Settings → Automations, toggle off) once the add-on is set up. Keep them for a week or two rather than deleting, in case you want to roll back.

### Hive's own schedules

With "Switch radiators to manual mode" on (the default), the add-on moves the Hive thermostat and Hive TRVs into manual mode so their schedules in the Hive app stop applying. Your Hive app schedules are not deleted; they come back into play if the add-on stops.

## Where your data is kept

Two places (for heating; lighting keeps everything in `lighting.json`):

- **Home Assistant's own history** (its recorder database, `home-assistant_v2.db` in your config folder unless you've moved it to MariaDB or similar). The add-on reads from it but never writes to it: room and valve temperatures, the boiler's on/off, outside temperature and gas cost. Detailed history is kept for 10 days by default; the daily statistics behind Insights are kept indefinitely.
- **The app's own folder** (`/data` inside the app; on the Home Assistant machine it's the Supervisor's data folder for this app). It isn't visible in File editor or Samba, but it is included in Home Assistant backups.

| File | What's in it | Kept for (Settings → History) |
|---|---|---|
| `heating.json` | Settings, rooms, schedules, current holds, boosts and snoozes, and what each room has learned (stop early, warm-up speed) | Always |
| `activity.json` | The Activity log | Activity log: 30 days to start with (1–365) |
| `daily.json` | Each day's totals: boiler hours, average outside temperature, each room's heating time and average temperature, gas cost | Daily totals: 400 days (30–1100) |
| `history.json` | Every half hour: each room's average temperature, target and minutes heated, the outside average and the boiler's minutes, for the history chart | Daily totals, as above |
| `targets.json` | What each room was aiming for, for the history chart | Room detail: 7 days (1–90) |
| `calls.json` | When each room called for heat, for the room cards and the history chart | Room detail, as above |
| `lighting.json` | Lighting: groups, schedules, scenes, settings and the lighting Activity log (last 300 entries) | Always |
| `energy.json` | Energy: plans, settings and the energy Activity log (last 400 entries) | Always |
| `entities.json` | Which Home Assistant entities to make, and which it made (to remove them when they go) | Always |
| `patterns.json` | Changes made by hand over the last five weeks, the schedule changes suggested from them, and those made (for Undo) | Always |
| `entity-ids.json` | For each device the app uses, its permanent Home Assistant ID and last name, so a renamed one can be followed | While it's in use |

**Settings → Heating → History** shows how much each uses. Lowering a number deletes the older records when you save. The Activity tab shows the latest 60 entries; **Show older** pages back through the rest. Home Assistant's own history isn't changed by these settings: set `purge_keep_days` under `recorder:` in Home Assistant's configuration for that.

Uninstalling the add-on can remove this folder, so take a backup first if you might want it back.

## Who can use it

The panel is visible to every Home Assistant user, not just admins, so give each person in the house their own HA login and they can use it from the Home Assistant app on their phone, at home or away (over your existing remote access).

## Troubleshooting

- **A room shows "No temperature reading"**: its TRVs and thermometer are all unavailable. It won't call for heat until a reading comes back.
- **Hive changes take a minute to show**: Hive is polled through the cloud. The add-on waits 3 minutes (configurable) before re-sending a command.
- **A device was renamed in Home Assistant**:
  - **A new name** (the name shown in Home Assistant) appears here straight away, everywhere: lighting groups, rooms, cameras, the dashboard card.
  - **A name changed in the maker's app** (Hue, Tapo, Shelly and so on) reaches Home Assistant only when that integration reloads (Settings → Devices & services → the integration → ⋮ → Reload, or a restart). If you've ever named the device in Home Assistant, that name stays and the maker's app's name is ignored.
  - **A new entity ID** (e.g. `switch.kettle_plug` to `switch.kitchen_kettle`, or renaming a device with "Change entity IDs" ticked) is followed by itself: lighting groups, rooms (radiators, thermometers, the boiler, outside and gas cost), cameras and access points switch to the new ID, and Activity says so. This works even if the rename happened while the app was off or updating: the app keeps each device's permanent Home Assistant ID and matches it up when it starts. An integration removed and added back is matched by its own ID for the device. A device that has gone for good keeps showing its last name.
  - Renames made **before version 1.11.1** can't be matched, as nothing was kept to match them by: that device shows as not found. Edit its group or room and tick the new one, once.
- **The screen looks out of date**: it updates live. If that connection drops without saying so (common when the Home Assistant phone app has been in the background), the panel refreshes as soon as you come back to it and reconnects by itself within about a minute. Anything you press updates the screen straight away either way.
- **The Activity tab** records every boiler start and stop, every room starting and stopping heating and why, boosts, schedule changes and changes made on a radiator. A room's start says what set it off ("Bathroom: heating, warming early to be 19° by 06:30: 18° now, and it warms about 1.8° an hour, so it started 50 min before. The boiler was already on for Main Bedroom", or "17.8° fell below 18.5°, where it starts", or a boost or hold) and its stop says where it got to ("warm enough at 18.7°, stopping 0.3° early so the radiators' leftover heat takes it to 19°, after 12 min"). A change made on a radiator says who made it: on the radiator itself or in its own app (Hive), a named person in Home Assistant, Home Assistant Cloud (Alexa or Google), or an automation, script or voice assistant. **Heating on and off** shows just those and the boiler; **Changes** everything else. Hovering over a room's mini graph where it was heating says why too ("heating, warming early for 19°").

Settings and schedules are stored in the add-on's `/data` folder and are included in Home Assistant backups.

# Lighting

## First steps with lighting

1. Open **Home**, switch to **Lighting**, then **Settings → Add a group**, or start from one of your Home Assistant areas. A group can be a room, the Christmas lights or the outside sockets, and can mix lights and sockets. Each light or socket belongs to one group.
2. Open **Schedules**, pick a group and tap a day to add changes: a clock time or around sunset/sunrise, on or off, brightness and warmth where the light supports them, and an optional slow fade for waking up and winding down. Use **Also use for** and **Also use in** to copy to other days and groups.
3. Turn off any Home Assistant automations that already switch these lights on a timer. Toggle them off rather than deleting them so you can go back.

## How it behaves

- Changes at a wall switch, in the Home Assistant app or by voice are left alone until the group's next scheduled change. The Activity tab says who changed what, and lists each scheduled change that switched something ("Lounge: on at 70% (schedule)", or "(schedule from 06:30)" if it happened later than its time, say once the app started or it got dark enough), and Away's lived-in lights coming on and going off. A change that follows a mode change (Away, back to Schedules) or "back to schedule" is said once, in that line. Lights coming on for movement aren't listed, as there can be dozens a day; the add-on's own log has every command.
- Changes made in this app last until the next scheduled change, or for 30 min to 4 h if you pick that in the group's details.
- Saving a schedule doesn't change any lights there and then: the new schedule takes over from its next change. To apply it straight away, open the group and press **Back to schedule**.
- A few seconds after switching a Zigbee light (ZHA), the app asks Home Assistant to read the light's real state back, so a bulb that ignored the command is caught and switched again. After switching a light off it checks again at 20 and 50 seconds: a light that comes back on by itself within a minute, with nobody behind it, is switched off again and Activity says so. A person at a wall switch more than a minute after the off is respected as usual. The Log tab has a line for every command and anything a light did by itself.
- **Away** keeps everything off, except groups set to look lived in, which come on a little after sunset and go off around a set time (and, if chosen, on dark mornings until about sunrise), varying each day. Away is shared with the heating: see [Away for the whole house](#away-for-the-whole-house).
- **Manual** (between Schedules and Away) leaves lights and sockets as they are: no schedule or movement switches anything until someone changes them, here, at a switch or from Home Assistant. A change made here lasts until it's changed again, or for the 30 min to 4 h picked in the group's details and then back to how it was. Back on **Schedules**, each group is left as it is until its next scheduled change ("Left as it is from Manual until 18:00, then its schedule takes over"). Each group's details have a **Schedule / Manual** switch: one group in Manual while the rest follow their schedules, or one kept on its schedule while the house is in Manual (until the mode changes). A group's own Manual lasts through Away, which comes first while it lasts. Away automatically doesn't start from Manual on its own (it still follows the heating going to Away).
- **All off** (with the scene buttons) switches everything off until each group's next scheduled change (in Manual, until changed). Schedules keep running.
- **All off in…** does the same after a while: pick 10 seconds, 30 seconds, 1, 2, 5, 10, 15 or 30 minutes, 1 or 2 hours (handy for leaving a room, going up to bed or going out). The button shows the countdown, and when it'll happen, with **Cancel**; pressing All off meanwhile does it straight away. Activity lists both. `sensor.home_lighting` has the time it's due in `all_off_at`, for automations. If the app is stopped when it's due, it's done when it's back, unless that's more than 15 minutes later.
- A movement sensor can turn a group on for a few minutes when it would otherwise be off. A light-level sensor stops a group switching on when it's already bright.
- When the app stops or updates, lights and sockets are left exactly as they are. If a scheduled change was missed while it was stopped, it catches up on start.

## Each light and socket

A group is normally one control: one power button and one brightness for everything in it. To control the lights and sockets in a group one at a time as well, turn on **Settings → Lighting → Each light and socket**, separately for the Lighting page and the dashboard card. Each one is then listed under its group with its own switch and, where it dims, minus and plus. A change to one is like any other change: it lasts until the group's next scheduled change, and the rest of the group is left as it is. Groups with just one light or socket stay as they are. (Each light can always be switched from a group's details too: tap its name on the Lights page.)

## Scenes

Scenes are buttons at the top of the Lights page that set several groups at once. Make and edit them in **Settings → Scenes**. For each group you can leave it alone, turn it on at a brightness and warmth, or turn it off, and optionally only for a few minutes before it goes back to its schedule. A scene lasts until each group's next scheduled change, or "until the morning" (the first scheduled change after 05:00, which you can change).

A **Goodnight** scene is included: everything off until the morning.

To run a scene from Home Assistant (a dashboard button, an automation, or Alexa via a script), make a script:

```yaml
alias: Goodnight
sequence:
  - event: lighting_control_scene
    event_data:
      scene: Goodnight
```

Use `scene: All off` to switch everything off. The mode can be changed the same way with the `lighting_control_mode` event and `mode: away`, `schedules` or `manual`. Because Away is shared, that sets the heating too (unless the heating is switched off). These event names are unchanged from Lighting Control, so existing scripts keep working.

## Seasons and night-time movement

In a group's settings:
- **Season**: run the schedule only between two dates each year. Outside them the schedule sleeps and the group is left alone.
- **Use a lower level at night**: movement turns the group on at a lower brightness between two times.

# Cameras

Cameras start off. Turn them on in **Settings → General → What it looks after**, then add your cameras in **Cameras → Settings → Add a camera**.

Any camera Home Assistant knows about can be added: UniFi Protect, Reolink, Ring, Frigate, Tapo, Hikvision, Amcrest, Nest, Blink, ONVIF and generic RTSP cameras among them. Home Control uses what Home Assistant already has for each camera, so there's nothing to set up per make:

- **Pictures** come through Home Assistant, every 10 seconds while the Cameras page is open. Tap a picture for Home Assistant's own live view.
- **Movement** comes from the camera's own sensors in Home Assistant (motion, person, vehicle, animal, package, the doorbell). In a camera's settings, choose which of them count: untick plain motion to be told only about people, vehicles or the doorbell.
- **Camera settings** (the button on each camera) are the camera's own switches and choices in Home Assistant, grouped in plain words: privacy, recording, detection, night vision and picture, lights and sound, moving the camera, and the device itself. What's there depends on the make: UniFi Protect and Reolink offer a lot, Ring rather less, a plain RTSP camera nothing.

## Alerts

Movement alerts go to the phones chosen in **Cameras → Settings → Phones to alert**: phones with the Home Assistant app are listed first. With **Send a picture with each alert** on, the alert carries a picture from the camera at that moment (on iPhones, a long press shows the live view). Tapping it opens the Cameras page.

Each camera alerts on its own schedule:

- **Always**
- **When everyone's out**: whenever the house is on Away, set by hand or by Away automatically (Settings → General → Away).
- **Between set times**, such as 23:00 to 06:30.
- **When everyone's out, or between set times**
- **Never**

New cameras start on "when everyone's out". The bell on each camera on the Cameras page turns its alerts off and on again without losing its schedule. **At most one alert every (minutes)** stops a busy scene (a cat in the garden) sending one alert after another; movement is still saved in between.

Alerts say what was seen, most specific first: "Someone at the door", "Person seen", "Vehicle seen", "Animal seen", "Package seen", or "Movement".

**Offline cameras**: a camera that's been offline for a while (5 minutes to start with) is reported to the same phones, and again when it's back. A camera can be left out of these in its own settings.

A camera counts as offline when Home Assistant shows it as unavailable, or when its own integration's "connected" sensor (Amcrest, Axis and Hikvision cameras have one) says it's disconnected, and its pictures have stopped coming. The Cameras page says which, under **Offline** on the camera and in its **Camera settings**. Sensors from other integrations that Home Assistant has put on the same device, such as a network tracker, don't count.

Some integrations (UniFi Protect among them) can show a camera as unavailable while it's working. When Home Assistant says a camera is down, Home Control looks at its pictures every minute: while they keep changing, the camera counts as online and its Camera settings say what Home Assistant shows. Home Assistant won't record from a camera it shows as unavailable, so until it shows it as working again only pictures are saved, and Activity says so. Reloading the camera's integration (Settings → Devices & services) usually puts it right.

Phones are told about an offline camera once, even if Home Control restarts in between. A camera that's already offline when you add it isn't reported.

## Recordings

On movement, a picture and a short clip (30 seconds to start with, starting 5 seconds before the movement) are saved in Home Assistant's media folder, under **Media → home_control**, and play from the **Activity** page. Each camera has its own schedule for this, with the same choices as alerts; new cameras save always.

- Clips need the camera to give Home Assistant a video stream. Cameras that don't (some cloud and battery cameras) save pictures only, and Activity says so once.
- Clips and pictures are deleted after 14 days (**Cameras → Settings → Recordings**).
- This is in addition to anything the camera or its own app records (a UniFi or Reolink recorder, an SD card, a cloud plan), which carry on as they are. The camera's own recording mode is usually under its **Camera settings → Recording**.

## Cameras on a dashboard

The Home Control card can show the cameras:

```yaml
type: custom:home-control-card
show: cameras
```

Each camera's picture (tap it for the live view), whether it's offline or seeing movement, and its last movement. Up to four of a camera's own settings can be put on the card to switch from there, such as a floodlight, a siren or privacy mode: choose them in the camera's settings under **On the dashboard card**.

`sensor.home_cameras` has how many cameras are online, a `summary` ("All 4 cameras online. Last movement: Driveway, 21:42"), `away`, and `cameras`: each camera's `name`, `entity`, `online`, `moving`, `last_movement`, `alerts_now`, `recording_now` and the `controls` chosen for the card.

# Wi-Fi

Wi-Fi starts off. Turn it on in **Settings → General → What it looks after**. It uses Home Assistant's **UniFi Network** integration (Settings → Devices & services → Add integration → UniFi Network, signed in with a local admin account on your UniFi console), so there's nothing else to set up: your access points, networks and the devices on them appear straight away.

## Access points

Each access point with its model, whether it's online, how many devices are on it (tap the number to see them), how long it's been up, and whether a firmware update is waiting. On each:

- **Light on / Light off** switches its status light. **All lights off** and **All lights on** do every access point and switch at once.
- **Restart** restarts it. Devices on it drop off for a minute or two and move to another access point if they can.
- **Switch off / Switch on**, once you've chosen the PoE port it's plugged into (below).

Under the count, each access point lists the devices on it, with the network and band each is using (the first six, and **Show all** for the rest). Its count comes from UniFi, so it can include devices Home Assistant isn't tracking; the list says how many (see **Track them all** under Devices).

Switches, the gateway and other UniFi devices are listed under **Other network devices**, with their lights and a restart button. Which is which is worked out from each device's model; change it in **Wi-Fi → Settings → What each device is**, or hide a device.

### Switching an access point off

Home Assistant's UniFi Network integration can't switch an access point itself off, but it can turn off the PoE port on the UniFi switch (or gateway) that powers it, which does the same. In **Wi-Fi → Settings → Access points**, choose the port each access point is plugged into: the ports on the switch it's connected to are listed first. Home Assistant keeps PoE ports turned off to start with; choosing one here turns it on in Home Assistant, which takes about a minute.

An access point can then be switched off from its card, and **off between two times** each day (a garden access point overnight, say). An access point powered by a PoE injector, or a switch that isn't UniFi, can't be switched off from here.

## Networks

Each Wi-Fi network with a switch to turn it off and on everywhere, how many devices are on it, and its schedule. Turning a network off asks first: devices on it drop off until it's back, and if this page reaches you over that network, you'll lose it.

Each network lists the devices on it, with the access point and band each is using, in the same way.

**QR code to join** shows a code a phone's camera can read to join the network: handy for guests. The code holds the network's password, so share it with people you'd give the password to. Home Assistant keeps these codes turned off to start with; the first time, Home Control asks it to turn the code on, which takes about a minute.

## Devices

Everything on the network: its name, which network and access point it's on, 2.4, 5 or 6 GHz, its address and maker, or when it was last seen. Filter by network or access point, show everything seen recently as well as what's connected now, or search by name, address or maker.

- **Track them all.** Home Assistant's UniFi Network integration only tracks devices it already knows about (from another integration), and keeps the rest turned off. Home Control says how many, and **Track them all** turns them on in Home Assistant, adding a device tracker for each. You can turn any of them off again in Home Assistant.
- **Block.** A device in the UniFi Network integration's list of devices to block (in Home Assistant: Settings → Devices & services → UniFi Network → Configure) gets a **Block** button here, and **Allow** to let it back on.

Devices seen by other router integrations in Home Assistant (a Fritz!Box, Netgear or nmap, say) are listed too.

## Schedules

In **Settings**:

- **Status lights at night**: the lights on the access points and switches go off at the first time and back on at the second, every day. Choose which devices, or leave them all ticked.
- **Network schedules**: each network can be **off between two times** (a children's network overnight) or **on only between two times** (a guest network in the day).
- **Access points**: off between two times, once its PoE port is chosen.
- **PoE ports**: any other port switched off while away (below).
- **Connected devices**: list the devices on each access point, on each network, and on the dashboard card. The first two start on, the card off.

Each change is made once, at its time (or when the device is next online, if it isn't then). Switching something by hand in between is left alone until the next scheduled change. Saving a schedule puts things as it says right away. Everything the schedules do, and every change made here, is listed on **Activity**.

## Away for the Wi-Fi

When the house goes to Away (from the Heating or Lighting page, the phone alert, phone locations or Home Assistant), Wi-Fi can switch things off too, and put them back when someone's back. Nothing is switched off unless you choose it:

- **A network**: **Off while away** under each network in **Settings → Network schedules** (a guest or children's network, say).
- **An access point**: **Off while away** under each access point in **Settings → Access points**, once its PoE port is chosen. It takes a few minutes to start again afterwards.
- **Anything else on a PoE port** (a speaker, a screen, a camera indoors): **Settings → PoE ports** lists every PoE port on your UniFi switches, with **Off while away** and a name for what's plugged in. Ports an access point is plugged into are set under Access points instead. Home Assistant keeps PoE ports turned off to start with; ticking one asks it to turn it on, which takes about a minute.

Each is switched off once, as the house goes to Away (or as soon as it's online, if it isn't then); switching it back on by hand meanwhile is left alone, and its schedule doesn't switch it back on. When someone's back, each goes to what its schedule says now, or back on if Away switched it off and it has no schedule. Activity lists both, and the Wi-Fi pages say what's off while you're away.

Anything that only reaches the network through what's switched off goes offline too: smart plugs, bulbs and cameras on that Wi-Fi, including lights set to look lived in, and Home Assistant itself if it's connected through it. Phone locations come from the phones' own connection, so Away automatically still works.

## Wi-Fi on a dashboard

```yaml
type: custom:home-control-card
show: wifi
```

Each access point with how many devices are on it and a button for its status light, and each network with a button to turn it off and on (turning one off takes a second tap, so it can't happen by accident). With **List them on the dashboard card too** on (Wi-Fi → Settings → Connected devices), the names of the devices on each are under it. Tap the title to open the Wi-Fi pages.

`sensor.home_wifi` has how many devices are connected, a `summary` ("3 access points online · 24 devices connected"), `leds_schedule`, `access_points` (each one's `name`, `model`, `online`, `switched_off`, `clients` and `led`) and `networks` (each one's `name`, `entity`, `on` and `clients`), and each one's `devices` (names) when they're listed on the card.

# Energy

Energy starts off. Turn it on in **Settings → General → What it looks after**. It reads from two places, and uses whichever you have:

- The **Octopus Energy** integration (from HACS: "Octopus Energy" by BottlecapDave, added in Settings → Devices & services with your Octopus API key): every half hour's price for today and tomorrow, the price now, today's cost and use (with an Octopus Home Mini; without one, the last full day's from your smart meter), the gas price and cost, and, on Intelligent Octopus, the car.
- Home Assistant's own **Energy dashboard** (Settings → Dashboards → Energy): each day's use and cost for the History page, and the devices it measures for "What used the most". It works with any supplier; without Octopus, the price now comes from the price you gave it.

Settings → Energy → **Where the figures come from** says what it found.

## Today

- **Electricity now**: the price per kWh, whether it's **cheap**, **standard** or **peak** (or, on Agile, **paid to use** when it's below zero), when it next changes and to what. On Intelligent Octopus Go: the off-peak night, and any **extra cheap** times while the car is charging, when the whole house gets the off-peak price. With a Home Mini, the power you're using now.
- **Today so far**: electricity and gas cost and use, with the standing charge, a bar for each half hour (or hour) used, and the last full day's cost.
- **Prices today and tomorrow**: a bar for each half hour, coloured by band, with now marked and the cheapest 3 hours ahead shaded. Hover over or tap a bar (or use the arrow keys) for its time and price. **Show as a list** lists every price from now on. With prices that change through the day (Agile), the cheapest 1, 2 and 3 hours from now are underneath.
- **The car** (Intelligent Octopus): what it's doing (smart charging until 04:30, bump charging, ready to smart charge), when Octopus plans to charge it, and how much it's charged today. **Bump charge now**, the **charge to** percentage, the **ready by** time and **smart charging** can be changed here, as in the Octopus app. With a charger rather than the car itself linked to Octopus (a Projekt EV or Ohme charger, say), there's no battery level.

## Plans

A plan switches a socket (or any switch) on at the cheapest time before a deadline, and off again after: say the dishwasher, for 2 hours, done by 07:00, every day. Set the appliance going with its socket off; when the socket comes on, it runs.

- **In one go** finds the cheapest unbroken stretch, for things that can't stop part way (a dishwasher, a washing machine). **Can be split up** takes the cheapest half hours wherever they are, for things that can stop and start (a hot water tank, a storage heater).
- **Only if it's this cheap**: if there's no time at that price or less before the deadline, it doesn't run that day, and Activity says so.
- **Every day** or **just once** (a once-only plan turns itself off after it runs).

Each plan shows when it'll run, at what average price, and how that compares with the average between now and its deadline. Until all the prices up to the deadline are known (Agile's for tomorrow come in at about 4pm), the time shown may change; it doesn't start on a guess unless the deadline is close. On Intelligent Octopus Go it uses the off-peak night, or an earlier cheap stretch while the car charges if one's long enough. If the socket was already on when its time came, it's left on at the end. **Skip next** skips the next run, and **Stop now** stops one that's running (switching the socket off).

## History

Each day's electricity and gas cost (or use, if the Energy dashboard has no costs) for the last 7, 30 or 90 days, with the totals and the average a day. Hover over or tap a day for its figures, or **Show as a table**. **What used the most** lists the devices in the Energy dashboard by how much they used, and their share of the total.

## Phone alerts

In Settings → Energy → **Phone alerts**, choose the phones, then any of:

- **When electricity gets cheap**: when the price falls to the level you set or below, once each time it does.
- **Tomorrow's prices when they come in**: for prices that change each day (Agile, Tracker), the cheapest 3 hours and the dearest time. Not sent for two-rate tariffs like Go, where every day's the same.
- **When a plan switches something on**.

## Cheap and peak

The bands are worked out from the prices: with two rates (Go, Intelligent Octopus Go) the lower is cheap and the other standard; with Flux or Cosy, the lowest cheap and the highest peak; with Agile, the cheapest quarter of the day cheap and the dearest seventh peak. Or set them by hand in Settings → Energy → **Cheap and peak prices**.

## Energy on a dashboard

```yaml
type: custom:home-control-card
show: energy
```

The price now and its band, when it next changes, today's cost and the power being used, a small chart of today's and tomorrow's prices, the car with a **Bump charge** button, and when each plan runs next. Settings → Energy → **Dashboard card** chooses which of the chart, the car and the plans to show (or `chart: false`, `ev: false`, `plans: false` in the card's YAML). Tap the title to open the Energy pages.

`sensor.home_energy` is the electricity price now in pence per kWh, with `band`, `tariff`, `next_price`, `next_at` and `next_text`, `today_cost`, `today_kwh`, `gas_today_cost`, `gas_price`, `last_day_cost`, `demand_w`, `export_price`, `cheapest` (the cheapest 1, 2 and 3 hours from now), `limits` (where cheap and peak start), `rates` (today's and tomorrow's: start time, pence, band), `ev` and `plans`, for your own dashboards and automations.

