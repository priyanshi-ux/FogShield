# AWS deployment (not executed)
The SAM template is a prototype. Validate packaging, dataset access and Lambda writable storage before deployment. Do not deploy without authorization and a cost review.

Cleanup: after reviewing resources and backing up needed data, use `sam delete --stack-name YOUR_STACK` or `aws cloudformation delete-stack --stack-name YOUR_STACK`. Nonempty S3 buckets may require separate authorized cleanup.
