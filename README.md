<img src="public/icon-192.png" width="80" alt="Two interlocking lavender and mint speech bubbles">

# Sobretaula

Someone asks *«Qui vol una mica més de torró?»* By the time the nougat reaches you, you want to have answered. Sobretaula puts the original words above their translation on a phone in the middle of the table.

### Take a seat

Open the published GitHub Page and choose **Start practice**. A five-turn conversation demonstrates returning speakers, an uncertain voice, silent look-back, and timed replay. Practice uses bundled sample audio and scripted captions, with zero provider requests. On iPhone, use Safari’s **Share → Add to Home Screen**.

### Listen live

Choose **Live microphone**, enter your Soniox project key, and choose a translation language. The browser streams directly to Soniox for speaker-labeled captions and translation. Choose a caption size you can read from your seat. Scroll earlier turns above the current caption. Pause to save audio and timed captions in this browser’s IndexedDB.

Live mode uses your provider’s metered API. Microphone audio goes to the selected provider. Keys default to memory. **Remember key on this device** uses local storage and **Forget key** clears the selected key. GitHub project Pages under the same owner share an origin, so other scripts hosted on that origin can access remembered keys. Use a dedicated key or keep it in memory. Clearing browser data also clears saved conversations.

### Run locally

Requires a modern browser. No build or package installation.

~~~sh
python3 -m http.server 8080 --directory public
~~~

Open http://localhost:8080. For a phone on a LAN, serve over HTTPS so the browser can request the microphone. Run the offline regression checks with Node 22 and `node --test`.

### Ship a change

Open a pull request against main. **Site checks** validates JavaScript and the installable app assets. Pushes to main publish only the public directory through GitHub Pages. Production requires Pages set to GitHub Actions. The setup script configures Pages, requires pull requests and passing checks, and enables automatic deletion of merged branches. A solo maintainer can merge their own passing PR.

### Catalan listening link

Open [Sobretaula per escoltar](https://obartra.github.io/sobretaula/transcripcio/) on the listener’s phone. For a Home Screen install, install from this link and open the installed app before provisioning it. Tap **Historial**, then tap the **Sobretaula** wordmark five times within three seconds. Paste a US-region Soniox project key into the blank field. A plausible key saves automatically. For manual typing, press Done or Enter when finished. This form can replace a key but always opens empty. The browser stores the key on this origin, so the gesture is a convenience for a trusted device.

**Comença a escoltar** starts a metered live session. Catalan and Spanish speech receive original captions only. Other detected languages receive Catalan captions and spoken translations. Pause to review saved conversations. This link keeps its key and history separate from the standard interface.
