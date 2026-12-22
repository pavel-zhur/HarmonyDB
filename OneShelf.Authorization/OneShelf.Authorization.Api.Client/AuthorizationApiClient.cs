﻿using Microsoft.Extensions.Options;
using OneShelf.Authorization.Api.Model;

namespace OneShelf.Authorization.Api.Client;

public class AuthorizationApiClient
{
    private readonly AuthorizationApiClientOptions _options;

    public AuthorizationApiClient(IOptions<AuthorizationApiClientOptions> options)
    {
        _options = options.Value;
    }

    /// <summary>
    /// Whether the identity is the service's: it carries the service code.
    /// </summary>
    public bool CheckIdentityRespectingCode(Identity identity)
        => !string.IsNullOrWhiteSpace(_options.ServiceCode) && identity.Hash == _options.ServiceCode;
}
