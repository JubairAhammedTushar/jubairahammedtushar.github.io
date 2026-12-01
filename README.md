# Jubair Ahammed Tushar — Cybersecurity portfolio

**Website:** https://jatushar.co.uk/ and https://jubairahammedtushar.com/ (both reach the same site; the old address, jubairahammedtushar.github.io, redirects there too)

A static GitHub Pages cybersecurity portfolio covering network security, security operations, identity and access, authorised ethical hacking and incident response, built around a self-hosted lab I run remotely.

**Public Cipherline project:** [https://github.com/JubairAhammedTushar/cipherline-lab](https://github.com/JubairAhammedTushar/cipherline-lab). It contains the Wazuh detection code, automated tests, security examples and architecture notes. The private installer scripts and gateway configuration are not published.

## Portfolio policy

I distinguish what I have actually built and run from concepts, reconstructed practice history and planned labs. A card appearing on the website is **not** a claim that the entire project is deployed, tested or professionally assessed.

| Status | What the label means |
| --- | --- |
| Running · self-reported | Deployed and in use; evidence is my own screenshots and logs, with no independent audit. |
| Reported build / hands-on | Personal experience reported in previous work. Historical logs are not always preserved. |
| History | Earlier systems and concepts that led to the current projects; a concept was never built. |
| Practice · authorised | Offensive-security practice on systems I own or guided platforms; no reports or exploit output are claimed. |
| Training & results | Diploma module results; no claim that every exercise is preserved or independently verified. |

As of 21 November 2026, the site has eight entries, each labelled with its security domain: three running parts of the lab (Cipherline, the home SOC, and identity and access hardening), the offensive security lab, router WireGuard remote access, a personal malware recovery case, the history of the gateway, and diploma training. Planned labs are one "Next" line rather than entries.

## Projects to explore

- **JAT Cipherline 2300:** A Proxmox home lab in Bangladesh, run remotely from Cardiff: multi-protocol VPN, Nextcloud, Vaultwarden, Pi-hole, a Kali VM and one master console. Built with AI-assisted engineering.
- **Home SOC:** Wazuh with custom decoders, rules and a self-test; Splunk dashboards; Suricata IDS.
- **Identity & access hardening:** TOTP and passkey sign-in, phone-confirmed lab controls, Tailscale-only administration and SSH keys limited to fixed jobs.
- **Offensive security lab:** Kali Linux with a passed-through Wi-Fi card, Nmap, Wireshark, Metasploitable 2 and TryHackMe, on systems I own.
- **JACG-2300:** a historical design and installer-prototype effort, not a deployed gateway. Its ideas were implemented in JAT Cipherline 2300.

- **Mark 2000:** Earlier self-hosted Ubuntu proxy and VPN remote-access system.
- **TP-Link GE230 WireGuard:** Router VPN troubleshooting and cross-network remote connectivity.
- **Windows Trojan recovery:** Personal 2022 incident-response experience.
- **Diploma training:** CCNA, Linux and ethical hacking module results.

An **Experience** section lists work history: Trainee Manager at Popeyes (Cardiff, 2026), and earlier business development, marketing, IT and sales roles in Dhaka (2018–2026). An **Education & training** section lists the DIPTI diploma (in progress), TryHackMe intro rooms, DIPTI's AI Agent Builder Bootcamp and school certificates.

Also here: `detections/` (the Wazuh decoders and rules and the router Mail Log receiver, with tests that run in GitHub Actions), `cv/` (a two-page CV, without a phone number), and a lab map drawn inline in the page. The VPN's protocols are deliberately not listed.

Original gateway scripts and a private handover archive are **not automatically safe to post publicly**. Review them for keys, endpoints and personal data before any repository publication.

A private **21 November 2026 gateway backup** was reviewed for archive readability and console database consistency. Its [sanitised evidence note](evidence/cipherline-backup-review.md) explains precisely what this review supports and what it does not. The backup is not uploaded here, is not a complete home-lab backup, and no restore has yet been demonstrated.

## Site structure

- `index.html`: Complete mobile-responsive portfolio page with semantic sections, an inline SVG lab map, accessible navigation and evidence-labelled case studies. It opens with a light, minimal scroll story: a realistic microchip (etched CIPHERLINE 2300 after my lab) burns away with a glowing edge as a twisted rope of thick, braided white fibre-optic cables grows out of it and flares into a bloom, each cable running back to a fiery orange centre with a glowing tip and embers drifting up. The cables then sweep across the page with light pulses running along them, drop down, and rise again as a bloom at the bottom, while captions describe the lab. A "Browse my work" view opens every project, skill, job and link as a large card with previous/next.
- `src/world.js`: Reads the page's own sections into the browse view and draws their card images, then builds the 3D scene. Without WebGL the page shows a plain hero; with reduced motion the sculpture stays still.
- `src/chip.js`: The opening microchip with its burn-away effect.
- `src/fibres.js`: The fibre-optic cable sculpture (three.js): instanced tubes whose shapes are computed on the graphics card, lit with real shadows and reflections.
- `assets/world.js`: The built, minified bundle the page loads. Rebuild it after editing anything in `src/` with `npm install` then `npm run build`.
- `tests/test_site.py`: Dependency-free structural and content checks.
- `.github/workflows/site-check.yml`: Runs the checks on pushes and pull requests.
- `evidence/`: Sanitised evidence notes; private archives and installers are never committed.

No production VPN infrastructure, private client profiles, device credentials or CCTV feeds are hosted in this website repository.

## Run locally

The 3D gallery is an ES module, so serve the folder rather than opening the file directly:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Run the checks with:

```sh
python3 -m unittest discover -s tests -v
```

## Visitor analytics (Cloudflare Web Analytics)

This website supports **free, privacy-first Cloudflare Web Analytics**. It can show visits/page views, referrers and countries through your private Cloudflare dashboard. It does not provide a list of named visitors, and numbers are estimates rather than an exact count of distinct people.

**Activation is not automatic:** the Cloudflare site token must be created in the site owner's Cloudflare dashboard. Until it is supplied, `analytics.js` makes no tracking requests and the site remains functional.


**Activated 14 October 2026:** The public Cloudflare Web Analytics site token is now configured in `analytics.js`. This is a website identifier, not a secret or account API token. Check the Cloudflare Web Analytics dashboard for data beginning after activation; previously untracked visits cannot be counted.

**Moved 15 November 2026:** When the site moved to jubairahammedtushar.com, `analytics.js` switched to a new site token registered for that hostname. Cloudflare only accepts beacons from the hostname a token was registered for, so the old jubairahammedtushar.github.io site in the dashboard keeps its history but no longer receives visits.

### Activate tracking

1. Sign in at https://dash.cloudflare.com and open **Web Analytics** (not Workers & Pages).
2. Choose **Add a site**, enter **`jubairahammedtushar.com`** as the hostname and choose **Enable with JS Snippet installation** (the automatic option only works when traffic is proxied through Cloudflare; this site is served directly by GitHub Pages).
3. Under **Manage site**, copy the JavaScript snippet. Find the `token` value inside `data-cf-beacon` (typically 32 hexadecimal characters).
4. Edit `analytics.js` and replace the empty `CLOUDFLARE_SITE_TOKEN` value with that public **site token only**; do not paste your account API token, email, password, login cookies or Cloudflare API keys.
5. Commit and wait for GitHub Pages to deploy. Open the website in a browser without an ad blocker, then review visitor and pageview trends under **Cloudflare → Web Analytics** after a few minutes. Data prior to activation cannot be reconstructed.

This domain stays on GitHub Pages. You do **not** need to move DNS, proxy through Cloudflare, or buy a plan. The visitor statistics are visible in your Cloudflare dashboard, not publicly on the website. If the expected metrics do not appear, verify that you registered the exact hostname, disabled aggressive tracking blockers for testing, and entered the correct site token.

Reference: https://developers.cloudflare.com/web-analytics/get-started/

## Contact

- GitHub: https://github.com/JubairAhammedTushar
- LinkedIn: https://www.linkedin.com/in/jubair-ahammed-tushar
- Email: hello@jubairahammedtushar.com
- Also: hello@jatushar.co.uk
- Personal: jubairahmedtushar@gmail.com

This is an educational and personal portfolio, not a production-system status dashboard.

## Source-backed portfolio clarification (20 November 2026)

The owner supplied the private `cipherline-setup.sh` and `cipherline-services-install.sh` installers for review. They substantiate substantial gateway, console, service, and monitoring implementation, but are **not published in this repository** because they contain operational network information. Installation and day-to-day operation are owner-reported, not independently audited. The `detections/` directory remains the public code example. Do not equate script syntax checks or the mere existence of install code with a verified running service or restoration test.

## Writing update, 21 November 2026

I rewrote the homepage, About section, skills summary, all eight projects, employment history, education and contact section in a more personal style. The project details say what I worked on and what I am still learning, without claiming that every security exercise has been completed or independently assessed. The lab diagram, public detection code, private backup evidence note, contact links and downloadable CV are still here.
