# AG-BI User Guide

## What AG-BI does

AG-BI is Amineva Global's business information and intelligence platform. It helps customers discover business and industry information, access commercial intelligence products and request tailored information services.

## Customer access

1. Open the platform homepage.
2. Create an account or sign in.
3. Open the Information Directory.
4. Search the available business and industry information.
5. Review the published product description, scope and preview.
6. Complete the displayed checkout process to unlock paid deliverables.
7. Access purchases and released reports from the Customer Dashboard.

## Information Directory

The directory is intended to organize information such as:
- Business and company profiles.
- Manufacturers, suppliers, distributors and buyers.
- Products, categories and supply information.
- Market, industry and trade intelligence.
- Business opportunities and market risks.
- Published datasets, briefs and industry reports.

Coverage depends on the sources connected and records that have passed the applicable publication checks. The platform must not imply that information is live, complete or verified when it has not been checked.

## Info Services

Customers can submit tailored requests for:
- Trade and supplier information.
- Supplier, manufacturer and buyer discovery and verification.
- Product research and price comparison.
- Company and business information verification.
- Document, claim and report verification.
- Background research and independent information checks.

Requests are assessed individually. Where applicable, Amineva Global provides a quotation and explains the scope and payment requirements before work proceeds.

## Appointments and consultations

The platform supports request-submission appointments and paid professional consultations. Consultation checkout uses the existing Paystack flow. Appointment confirmation depends on server-side payment verification where payment is required.

## Payments and purchased information

Information-product checkout uses the existing Stripe implementation. Paid access is granted only after server-side payment confirmation and creation of the applicable customer entitlement.

The separate appointment/consultation flow uses Paystack. Customers should use the payment method and instructions presented for the specific service.

## Customer Dashboard

The dashboard provides access to account information, service requests, reports, purchases, payment status and entitlements associated with the signed-in customer.

## System Manager

The `/admin` route is reserved for authorized operations staff. Access requires the configured System Manager access code. The code is checked by the Supabase Edge Function for every administrative request. The System Manager supports intelligence records and sources, verification/publication review, information products, service requests, appointments, quotations, payments, customer access and audit history.

## Information quality

AG-BI uses source provenance and verification states to distinguish unreviewed information from corroborated or verified records. AI-assisted extraction and summaries are not themselves proof that a claim is true. Customers should review source dates, evidence and stated limitations when making decisions.

## Account and support

Use the account sign-in and password recovery options presented on the platform. For a tailored business information requirement, submit an Info Services request through the directory.
