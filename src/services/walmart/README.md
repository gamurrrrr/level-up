# Can Level Up connect to a Walmart account?

Checked 21 December 2026. **Short answer: no official way was found, so there is no "Connect Walmart" button.**

- Walmart's public developer site (developer.walmart.com) documents APIs for marketplace **sellers**, solution providers and **suppliers**.
- The Walmart Canada orders API returns orders placed with a *seller*. It uses keys given to that seller. It is not a sign-in for shoppers.
- We found no documented consumer sign-in (OAuth) that lets a shopper share their own purchase history with an app, in Canada or the US.
- We did not find an official "download my history as CSV" button either. Tools that promise this are browser add-ons made by other companies.

So the app never asks for a Walmart password, never reads account pages and never logs in for you.

## What works instead
- Import a CSV file you already have
- Paste the text of an order email or receipt
- Read a receipt photo with the optional AI helper
- Scan barcodes at home, or add items by hand

## If Walmart ever offers this
Add a new file here that returns `ImportedItem[]`. The grocery screen already knows how to review and save that.
