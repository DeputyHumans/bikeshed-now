<!-- SPDX-License-Identifier: Apache-2.0 -->

# Platform team standup: Wednesday, December 2, 2026

For Corvanta's platform team, and anyone waiting on its work: what is blocked and who is helping, then what each person finished and does next. Written to be read in under a minute.

09:30 Eastern, 14 minutes · Facilitator: Siddharth Nair · Absent: Grace Mwangi · From the call's transcript

## Blocked, and who is helping

- **Zoe Papadopoulos:** the data team has not sent the audit log schema. Helping: nobody yet.
- **Bruno Costa:** security has not signed off the new secrets store. Helping: Siddharth Nair, asking the security lead today.
- **Yerlan Abenov:** the staging certificate expired, so deploys to staging fail. Helping: Lina Haddad, renewing it this morning.

All three are checked again at Thursday's standup.

## By person

In the order they spoke.

- **Lina Haddad**
  - Done: build runners moved to the new image
  - Next: renew the staging certificate, then runner autoscaling
  - Blocked: no
- **Yerlan Abenov**
  - Done: log retention set to 30 days on every service (PLAT-412)
  - Next: ship the alerting change
  - Blocked: staging certificate
- **Bruno Costa**
  - Done: secrets store migration tested on staging
  - Next: write the rollback steps
  - Blocked: security sign-off
- **Zoe Papadopoulos**
  - Done: reviewed Bruno's migration script
  - Next: pair with Yerlan on alerting until the schema arrives
  - Blocked: audit log schema
- **Siddharth Nair**
  - Done: November cost report sent
  - Next: chase the security sign-off
  - Blocked: no

## Taken after standup

- Runner autoscaling costs: Lina and Siddharth, straight after.
