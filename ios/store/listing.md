# App Store listing

Copy each block into the field with the same name in App Store Connect.

**Name** (30 characters at most)

    Rearbound

**Subtitle** (30 at most)

    Own the ride. Hold the wheelie

**Category**: Games, then Racing and Sports. **Price**: your choice; free is the usual start.

**Promotional text** (170 at most)

    Lift the front, find the balance point and hold it. Hit the boost ramps, backflip high over the traffic, or leave the road and roam the open world.

**Keywords** (100 at most)

    dirt bike,motorbike,stunt,bikelife,moto,trick,ramp,backflip,motocross,ebike,offroad,freeroam,3d

**Description**

    One wheel up. How long can you hold it?

    Rearbound is a 3D stunt game about one perfect skill: balancing a dirt bike on its back wheel. Pull the stick back, feed in the gas and find the balance point. Every second you hold it pays, and every trick you add pays more.

    RIDE ON REAL PHYSICS
    Weight, grip, suspension and power are worked out as real forces. Lean too far and you loop it. Get greedy with the brake and the front slams down.

    STACK YOUR TRICKS
    Knee knockers, one leg, no hands. Hang off the side and drag your hand on the road. Swerve lane to lane without dropping the front. Mix different moves to raise your multiplier, then set both wheels down to get paid.

    HIT THE RAMPS
    Every ramp speeds you up and throws you high over the road. Backflips, frontflips, 360s, heel clickers, can-cans, Supermans and no handers. Land a flip on the back wheel and it pays double.

    EXPLORE THE OPEN WORLD
    Leave the highway for hills, dirt trails and big ramps. Go wherever you point the bike and chase the lights, which pay more as you go.

    SHARE THE ROAD
    Cars, vans, pickups and big rigs signal, brake and change lanes around you. Pass them close for extra cash. Not too close.

    RIDE DAY OR NIGHT
    Afternoon sun over a palm-lined coast, or one switch in the settings for wet roads, silver light and a city glowing in the dark.

    BUILD YOUR BIKE
    Spend what you earn in the garage on more power and new colors, and fix the fender you just scraped away.

    ALSO
    - First person view and three chase cameras
    - Plays upright or sideways, on iPhone and iPad
    - Works with no internet connection
    - No ads, no purchases, no account, no data collected

    These stunts are for the game only. Don't try them on a real road.

**What's new**

    First release.

**Copyright**: the year and your legal name or company, such as `2026 Your Name`.

**Support URL**: `https://unkownprodigy.github.io/Idk/support.html`

**Privacy policy URL**: `https://unkownprodigy.github.io/Idk/privacy.html`

(Both work once GitHub Pages is switched on; see ios/README.md.)

**Screenshots**: `iphone/` for the 6.9-inch iPhone and `ipad/` for the 13-inch iPad, in order.

## Questions Apple asks

- **App privacy**: choose "No, we do not collect data from this app".
- **Age rating**: answer no or none to everything except "Cartoon or Fantasy Violence", which is
  infrequent or mild (the rider falls off in a crash). There is no chat, no sharing, no ads and no
  location.
- **Trader status** (Business, Agreements, Compliance, Digital Services Act): every developer has to
  declare it, even without selling in Europe. Only you can decide which one you are. Someone doing this as
  a business is a trader, and Apple then shows that business's contact details in the EU store.
  [Apple's page](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)
- **Countries**: games need a government approval number for China mainland and a game licence for
  Vietnam, so leave those two out. App Store Connect says so if another country wants something more.
  [Apple's page](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information/)
- **Encryption**: already answered inside the app; it uses none of its own.
- **Third-party content** (content rights): yes, and you have the rights. See the next section.
- **Sign-in needed**: no.

## Notes for App Review

    The game needs no account and works offline. Tap Play, hold the Gas button and pull the left stick back to lift the front wheel. Open World is a second place to ride. Settings, then About and privacy, shows the privacy statement and licenses.

The garage calls the two bikes Stark VARG and Surron, and both look like the real ones. Apple can ask for proof that you
may use another company's product, so attach a written licence from each maker in the App Review attachments and add this
line to the notes:

    The motorcycles are used under licence from Stark Future and Surron. The agreements are attached.

Without a licence for one of them, delete its entry from `BIKES` in `js/config.js` before you build the app, and leave its
maker out of that line. Do not put "Stark", "VARG" or "Surron" in the name, keywords, description or screenshots unless
the licence says you may use the names for this.
