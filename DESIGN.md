# Design Direction: PLTGU Cilegon Logical Topology Editor

Design Read: Interactive Network Topology LLD Editor for PT. Indonesia Power (PLTGU Cilegon) network engineers, in an Engineering Drafting Studio technical CAD style with a crisp light drafting canvas default and full dark NOC control-room mode.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

## Brand Identity & Palette
- Light mode (default, Engineering Drafting Studio):
  - Drafting canvas: `#F4F7FA`
  - Solid panels and device sheets: `#FFFFFF`
  - Primary ink: `#0F172A` (17.85:1 on white)
  - Secondary technical ink: `#475569` (7.58:1 on white)
  - Core brand color 1 (PLN Technical Navy-Cyan): `#0B5384` (8.12:1 on white) for switch identity, active selections, and primary actions
  - Core brand color 2 (Firewall & Safety Orange): `#C2410C` (5.18:1 white text) for perimeter firewall and Reyee AP tags
  - Deliberate Accent (Trunk Crimson): `#B91C1C` (6.47:1 on white) reserved strictly for Trunk Allowed VLAN links and network audit alerts
- Dark mode (NOC Control Room):
  - Canvas: `#0B1120`
  - Solid panels: `#111827`, elevated device cards: `#1E293B`
  - Primary ink: `#F1F5F9` (16.19:1), secondary ink: `#CBD5E1` (11.95:1)
  - Primary accent: `#38BDF8` (8.28:1 on `#111827`, `#082F49` text on `#38BDF8` = 6.48:1)
  - Interactive borders: `#7C8EA6` (>= 4.5:1 on `#111827`, >= 3.7:1 on `#1E293B`)

## Typography
- Primary UI & labels: `IBM Plex Sans`, chosen for industrial engineering legibility and clean dense labels.
- Technical identifiers only (IPs, CIDR subnets, switch ports, VLAN IDs): `IBM Plex Mono` with tabular numerals for rapid scanning.

## Identity Motif & Visual Restraint
- Corner-tick engineering title block & technical layer frame echoing the official PT. Indonesia Power LLD sheet.
- Real extracted vendor logos from the source PDF (PT. Indonesia Power, Netdata, HPE Aruba, Fortinet, Indibiz, MyMedia, Icon+, TP-Link, MikroTik, ZTE) plus crisp custom SVG network hardware emblems (Cisco, Switch L2/L3, Firewall, Wireless AP, Head Office).
- Solid matte surfaces without glassmorphism stacks, zero decorative glow, zero decorative dots, zero emoji in UI copy.
- Subtle canvas drafting dots exist exclusively on the React Flow topology workspace (toggleable) to aid visual node alignment during editing.
