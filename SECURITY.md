# Security Policy

## Supported versions

Only the latest version on the default branch is assumed to receive security fixes. There are currently no published release branches or versioned support guarantees.

## Reporting a vulnerability

Please do not report exploitable vulnerabilities in a public GitHub issue. Use GitHub's **Report a vulnerability** option in the repository's **Security** tab when private vulnerability reporting is enabled. If it is unavailable, contact the repository owner privately through their GitHub profile.

Include the affected file or feature, impact, and concise reproduction steps. Do not include real users' personal data, private SDP invitations/answers, or live TURN credentials.

## Multiplayer privacy note

The online mode creates a direct WebRTC peer connection. Depending on browser and network configuration, the other participant may learn your public IP address. Users should connect only to people they trust. TURN credentials must be short-lived and must never be committed to this repository.
