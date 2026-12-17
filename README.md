<div align="center">

<img src="https://tenzu.net/media/images/tenzu_logo_full_animated_ufu8CCw.original.svg" alt="Tenzu logo" width="200" />

<a href="https://tenzu.net"><b>Website</b></a> •
<a href="https://tenzu.net/docs"><b>Documentation</b></a> •
<a href="https://community.tenzu.net/"><b>Community</b></a> •
<a href="https://fosstodon.org/@tenzu"><b>Mastodon</b></a> •
<a href="https://bsky.app/profile/tenzu.app"><b>Bluesky</b></a> •
<a href="https://www.linkedin.com/company/biru-scop-arl/"><b>Linkedin</b></a>

</div>


# About

[Tenzu](https://tenzu.app/) is your open-source companion tool to launch digital projects

Our mission is to help all actors in a project team, from Techs through Product and Designers up to Leaders, 
share knowledge and learnings to make informed decisions.

![tenzu screenshot](https://tenzu.net/media/images/demo-10-2026.original.webp)

## Features

- **Project spaces**: Multiple project spaces organised by workspace
- **KANBAN**: Unlimited kanban boards with custom statuses
- **Rich content**: Rich text editor, attachment, comment, tags, etc
- **Live collaborative editing** of tickets: See what others are typing and other changes in real time
- **SSO**: Connect to any authentication provider: OIDC, LDAP, Active Directory, etc
- **Permissions**: Granular permission system to control access to your projects
- **REST API**: Customise it based on your usage
- **Dark theme and Multi-language**: More languages and accessibility features will be added
- Scrum and issue tracking coming in 2027

### Roadmap

We keep the [roadmap section on our website](https://tenzu.net/roadmap) up-to-date with our goals & ongoing work.

For more details on the process we follow and current news, follow [our blog](https://tenzu.net/blog)

## Built with

<div align="center">

[![TypeScript][typescript-badge]][typescript-url]
[![Angular][angular-badge]][angular-url]
[![RxJS][rxjs-badge]][rxjs-url]
[![NgRx][ngrx-badge]][ngrx-url]
[![Storybook][storybook-badge]][storybook-url]
[![Jest][jest-badge]][jest-url]
[![Playwright][playwright-badge]][playwright-url]

</div>

## Tenzu back
The Tenzu app is only complete if you also use the [Tenzu backend](https://github.com/BIRU-Scop/tenzu-back/)
in combination with this frontend.

# Contributing

## Community

Welcome to our open source software community!

To keep up-to-date with all that is happening around Tenzu, join our [Community](https://community.tenzu.net/).

## Making contribution

We are not yet ready to receive source code contribution, please see [our Contribution policy](CONTRIBUTING.md).

## Code of Conduct

Help us keep the Tenzu Community open and inclusive.

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Support

For support request, see [Support](SUPPORT.md).
This project is ready for production.

## Security

For security issues, see [Security](SECURITY.md).

# Getting started

To be able to run the project locally, see [Installation instructions](INSTALL.md)

## Debug logs in production

By default, `debug()` logs only show in dev mode. You can enable debug logs at runtime in production:

- Temporary (until refresh): `window.__TENZU_DEBUG__ = true`
- Persistent (after refresh): `localStorage.setItem("tenzu.debug", "1"); location.reload()`
- Disable: `localStorage.removeItem("tenzu.debug"); location.reload()`

You can also enable it via `assets/configs/config.json` by setting `"debug": true`.

> [!WARNING]
> The main branch is the development version of Tenzu and it may be unstable.
> To use the latest stable version, switch to the production branch


# License

Disclaimer: Everything you see here is open and free to use as long
as you comply with the license. There are no hidden charges.
We promise to do our best to fix bugs and improve the code.

Please read carefully [our license](LICENSE.md).



<!-- MARKDOWN LINKS & IMAGES -->
[typescript-badge]: https://img.shields.io/badge/typescript-007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white
[typescript-url]: https://www.typescriptlang.org/
[angular-badge]: https://img.shields.io/badge/Angular-DD0031.svg?style=for-the-badge&logo=angular&logoColor=white
[angular-url]: https://angular.dev/
[rxjs-badge]: https://img.shields.io/badge/rxjs-B7178C.svg?style=for-the-badge&logo=reactivex&logoColor=white
[rxjs-url]: https://rxjs.dev/
[ngrx-badge]: https://img.shields.io/badge/ngrx-BA2BD2.svg?style=for-the-badge&logo=ngrx&logoColor=white
[ngrx-url]: https://ngrx.io/
[jest-badge]: https://img.shields.io/badge/jest-C21325.svg?style=for-the-badge&logo=jest&logoColor=white
[jest-url]: https://jestjs.io/
[playwright-badge]: https://img.shields.io/badge/playwright-45ba4b.svg?style=for-the-badge&logoColor=white&logo=data:image/svg%2bxml;base64,PHN2ZyB3aWR0aD0iMTYwLjQxbW0iIGhlaWdodD0iMTExLjc4bW0iIHZlcnNpb249IjEuMSIgdmlld0JveD0iMCAwIDE2MC40MSAxMTEuNzgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTMwLjg5NiAtMjUuMzM0KSIgZmlsbD0iI2ZmZiI+CiAgICA8cGF0aCBkPSJtOTQuNTA4IDQ4LjE1NWMtMTMuNTE2IDEzLjg0NS01MC4yNjQgMTguOTg5LTYzLjEwOSAxMy45NjItNS4wMjYzIDM5LjY1MiAyOC42NTcgNzkuMTc2IDU1LjE1MiA3NC42NCA4LjMwNTgtMS40MjE5IDE1LjA2LTcuOTcwMSAxOS41NjktMTcuMDg2LTEuNTUxOC0xLjY1MjktMi45OTkxLTMuNDk0NS00LjMyNjktNS41MTE4LTMuOTYyMi0xLjMyMy0yNC4wODktNi45NjMzLTM4LjE0OCA5Ljc3MSAwIDAgNS4wNS0xNy40MjQgMTkuNDY0LTE3LjY0MSA0Ljk0NDctMC4wNzQyIDExLjAwNyAxLjkyIDE4LjMzIDcuMjkzNi00Ljk2My03Ljc4MDMtOC4yMjY2LTE3LjkxNy05LjM0MjYtMjguNzU5bC0xNy4wMi02LjIxODcgMTYuMjU2IDEuNDc3OSAwLjM4MjkyLTAuNTk4NDFjLTAuMzYxMjYtOS45Mjg4IDEuMDk2LTIwLjE4NyA0LjctMjkuNTczLTAuNjE4NS0wLjU5OTMxLTEuMjQ5NC0xLjE4OS0xLjkwNzQtMS43NTd6bTEwLjkxIDEzLjg0NC01LjY3NzcgMi4wNzQzIDYuNDE1Ni0wLjU4MjkxYy0wLjI0NDA3LTAuNDk4MzItMC40NzgzOS0xLjAwMTEtMC43Mzc5NC0xLjQ5MTR6bS0zMy45MzkgMTYuNjk0LTMuOTA4MyAxOS41NDEtMjUuNDA0LTkuMjgyMSAyMS40OTUgMS45NTQ0em0zNC40NTEgOS41ODQ5czEuNzEyOCA1Ljg2OTIgNS44ODEzIDExLjQ2NGMwLjIxMDA4LTEuNzc0NyAwLjM0ODE3LTMuNTcyNiAwLjQyMzc0LTUuMzg0Mi0yLjE3NTUtMS42OTExLTQuMjk0NC0zLjY4NjUtNi4zMDUtNi4wNzk3eiIgc3Ryb2tlLXdpZHRoPSIuMjYwMzMiIHN0eWxlPSItaW5rc2NhcGUtc3Ryb2tlOm5vbmUiLz4KICAgIDxwYXRoIGQ9Im0xMTguOTEgMjUuMzM0Yy0zMy43NjQgMjkuMTUtMjEuNTg2IDk1LjU5NSA5LjA1NjMgMTAwLjg0IDMwLjE1NCA1LjE2MjEgNjguNDg5LTM5LjgyMSA2Mi43NjktODQuOTUtMTQuNjE5IDUuNzIwNi01Ni40NDMtMC4xMzM1MS03MS44MjUtMTUuODkxem0xMS42OTMgMjguMDIyIDMuNjcxNiAxOC4zNTktNy4zNDMyLTExLjQ3NC0yMC4xOTUgMS44MzU1em0zOC41NyA4LjQyMDIgNC40MDU0IDIyLjAyOS04LjgxMTQtMTMuNzY4LTI0LjIzMiAyLjIwM3ptLTU2LjI0NyAyNC41MDRjMTguOTk0IDIyLjYwOCA0Ny4zMzcgMTEuNTE1IDQ3LjMzNyAxMS41MTUtMzUuOTY3IDI3LjcxNi00Ny4zMzctMTEuNTE1LTQ3LjMzNy0xMS41MTV6IiBzdHJva2Utd2lkdGg9Ii4yOTYyOSIgc3R5bGU9Ii1pbmtzY2FwZS1zdHJva2U6bm9uZSIvPgogIDwvZz4KPC9zdmc+Cg==
[playwright-url]: https://playwright.dev/
[storybook-badge]: https://img.shields.io/badge/storybook-FF4785.svg?style=for-the-badge&logo=storybook&logoColor=white
[storybook-url]: https://storybook.js.org/
