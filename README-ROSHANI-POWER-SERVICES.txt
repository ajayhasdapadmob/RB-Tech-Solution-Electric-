ROSHANI POWER SERVICES WEBSITE

Primary website domain: https://roshanipowerservices.com/

This package is for Roshani Power Services only. Do not connect intelloelectric.com to this project.

Before deployment:
1. Deploy this project to the Cloudflare Pages project connected to the Roshani Power Services website.
2. Confirm the custom domain roshanipowerservices.com is attached to that Cloudflare Pages project and that DNS is correctly configured.
3. Keep the existing Firebase project and tenant records unchanged unless a planned migration is performed. The current code uses Firebase project rb-tech-solution and the Roshani tenant ID roshanipowerservices.
4. Verify Firestore records publicWebsites/roshanipowerservice and customers/roshanipowerservices, including active status, verified domain and subscription details.
5. Set the required Cloudflare Pages environment variables/secrets for Firebase service-account access before testing middleware-protected pages.
6. Test homepage, product loading, inquiry submission, customer login, admin login, image loading and subscription handling after deployment.

SEO files: robots.txt and sitemap.xml point to https://roshanipowerservices.com/.
