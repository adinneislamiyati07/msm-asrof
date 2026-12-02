# msm-asyrof-website
Website PT. Asyrof Fadel Ali | MSM ASYROF

## Firestore

Publish [firestore.rules](./firestore.rules) in the Firebase Console under
Firestore Database > Rules. The reservation form can create pending requests;
only signed-in users can read or manage the `reservations` collection. The
public website reads only `busAvailability`, which contains bus unit numbers
and trip dates/durations, not customer contact details.

The admin dashboard synchronizes approved requests to `busAvailability` and
removes entries when a request is rejected or deleted. Opening the dashboard
also synchronizes existing approved requests.

## Bus configurations

MSM 037 and MSM 038 each remain one physical fleet unit and offer `standard`
and `legrest` configurations. Reservations store the selected display label in
`buses`, while `busUnits` and `busAvailability.busUnits` retain the physical
unit numbers so both configurations share the same booking schedule.

The admin report can be exported as a formatted `.xlsx` file for a selected
week (Monday–Sunday), month, or year. Periods are based on when a reservation
was created.
