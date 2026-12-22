﻿using Microsoft.Extensions.Options;
using OneShelf.Authorization.Api.Client;
using OneShelf.Authorization.Api.Model;

namespace OneShelf.Common.Api.WithAuthorization;

public class SecurityContext
{
    private readonly AuthorizationApiClientOptions _options;

    public const string ServiceTag = "Service";

    public SecurityContext(IOptions<AuthorizationApiClientOptions> options)
    {
        _options = options.Value;
    }

    public void InitService()
    {
        if (IsService)
            throw new("Already initialized.");

        IsService = true;
    }

    public bool IsService { get; private set; }

    public Identity OutputIdentity => IsService
        ? new()
        {
            Hash = _options.ServiceCode,
        }
        : throw new("Not initialized.");

    public IReadOnlyList<string> TenantTags => IsService
        ? new List<string>
        {
            ServiceTag,
        }
        : throw new("Not initialized.");
}
