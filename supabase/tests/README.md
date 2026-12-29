# Database checks

`privacy_and_money_checks.sql` creates made-up people inside one transaction, checks who can see and
do what (signed-out visitors, patients, doctors, labs, hub operators, admins), checks the settlement
maths, then rolls everything back. Nothing real is read or changed.

Run it in the Supabase SQL editor after every database change. Every row must show `ok = true`.
Add a check here whenever a new privacy rule or money rule is added.
