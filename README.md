# Coffee POS System

A free, open-source point of sale for coffee shops and small cafes. It works without internet on Android phones, tablets and Windows computers, and keeps every sale on the device.

![Taking an order](docs/screenshots/pos.png)

## Features

- **Sell**: tap products, take cash or GCash, see the change, view the receipt
- **Sales dashboard**: today, a specific day, a week or any date range, with best sellers, busiest hours and a comparison with the period before
- **Voids and refunds**: the sale stays in the history, with who did it and why
- **Products and categories**: add, edit, hide, search and filter
- **Users**: admins can open everything, cashiers see POS and their own sales for today
- **Import and export**: move the menu and sales between devices, or back them up, as CSV files
- **More than one device**: one main device collects the sales of the others

Prices are in Philippine pesos (₱).

![Sales dashboard](docs/screenshots/sales.png)

| Products                                                       | Payment                                                          | Sales                                                 | Menu                                                                |
| -------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------- |
| ![Products to sell on a phone](docs/screenshots/phone-pos.png) | ![Payment with a number pad](docs/screenshots/phone-payment.png) | ![Sales on a phone](docs/screenshots/phone-sales.png) | ![List of products on a phone](docs/screenshots/phone-products.png) |

## Try it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:5173 and create the admin account. Data is kept in that browser.

## Build the apps

**Windows installer**

```sh
npm --prefix desktop install
npm run windows
```

This makes `desktop/dist/Ward-Cafe-Setup-<version>.exe`. It is not signed, so Windows shows a warning the first time.

**Android APK**

You need JDK 21 (`JAVA_HOME`) and the Android SDK (`ANDROID_HOME`). Run this on Windows:

```sh
npm run apk
```

This makes `android/app/build/outputs/apk/debug/app-debug.apk`. It is a debug build. To publish the app, sign a release build with your own key.

## Before you use it in a real cafe

**Set your own recovery key in Settings on every device.** Anyone with the key can reset an admin password. The app starts with a built-in key, and because this code is public, that key is not a secret.

## Make it yours

The app is set up for a cafe named Ward Cafe. To use your own name and look:

| What                                | Where                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------- |
| Name on receipts                    | Settings, in the app                                                       |
| Name on the sign-in page            | `src/routes/login/+page.svelte`                                            |
| Default shop name                   | `src/lib/services/settings.js`                                             |
| Browser title and opening animation | `src/app.html`                                                             |
| Colors                              | `src/app.css`                                                              |
| Icon                                | `static/icon.svg`, `desktop/icon.png`, `android/app/src/main/res/mipmap-*` |
| Android name                        | `android/app/src/main/res/values/strings.xml`                              |
| Windows name                        | `desktop/package.json`, `desktop/builder.config.js`                        |
| Payment methods                     | `src/lib/services/sales.js`                                                |

## More than one device

Each device has its own database. Files carry data between them:

1. In Settings, give each device a name and leave "This is the main device" on for only one.
2. On the main device, export the products. Import that file on the others after every change. Their menu is replaced by the one in the file.
3. On the others, export the sales. Import those files on the main device to see everything together.

Importing the same sales twice is safe. A void or refund made after the first import is picked up by the next one, as long as the exported dates include the day of that sale. Users are not copied, so add them on each device.

There is a [one-page picture of these steps](docs/ward-cafe-flow.png) to share with staff.

## Data and backups

- **Windows:** the database is `%APPDATA%\Shad Cafe\data\shad-cafe.db`, with a copy for each of the last 14 days of use in `backups` next to it. To go back to one, close the app and copy it over `shad-cafe.db`. Uninstalling keeps these files.
- **Android:** the database is private to the app. Uninstalling the app or clearing its storage deletes it, so export sales regularly.
- **Product file:** holds products and their categories. On the main device an import adds and updates, and only removes products when asked. In a spreadsheet, leave `product_id` empty for a new product.
- **Sales file:** has one row per product sold. Importing skips sales that are already in the app, and imports nothing if any row is invalid.

## For developers

Built with [SvelteKit](https://svelte.dev), Tailwind CSS, SQLite, [Capacitor](https://capacitorjs.com) for Android and [Electron](https://www.electronjs.org) for Windows.

| Command          | What it does                                             |
| ---------------- | -------------------------------------------------------- |
| `npm run dev`    | Run in the browser                                       |
| `npm test`       | Run the tests. Do not run it at the same time as a build |
| `npm run lint`   | Check formatting and code                                |
| `npm run format` | Fix formatting                                           |

- Amounts are stored in centavos and dates in milliseconds. The tables are in `src/lib/db/schema.js`.
- **Receipt printer:** receipts are shown on screen as 32-column text for 58 mm paper. Printing is not built yet. To add a printer, set `printer` in `src/lib/services/receipt.js` to an object with `print(text)`. The Print button then appears.

Bug reports and pull requests are welcome.

## License

[MIT](LICENSE). You can use, change and sell it, as long as you keep the license text.
