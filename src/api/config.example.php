<?php
// Copy to config.php on the host (next to this file) and fill in. config.php is never
// deployed from git, so the address stays off GitHub.
return [
    'contact_to'   => 'you@example.com',          // where contact messages go
    'contact_from' => 'no-reply@your-domain.tld', // an address of your domain, so mail is not marked as spam
    // the key GitHub signs deploys with (the DEPLOY_KEY secret): 64 random hex characters, e.g.
    // from `openssl rand -hex 32`. Leave it out and api/deploy.php answers "not found".
    'deploy_key'   => '',
];
