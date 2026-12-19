﻿using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using OneShelf.Authorization.Api.Client;
using OneShelf.Authorization.Api.Model;
using OneShelf.Common.Api.Common;

namespace OneShelf.Common.Api.WithAuthorization;

/// <summary>
/// A function whose request carries an identity. Only the service's identity is accepted, and only when
/// <c>respectServiceCode</c> is set.
/// </summary>
public abstract class AuthorizationFunctionBase<TRequest>
    where TRequest : IRequestWithIdentity
{
    private readonly AuthorizationApiClient _authorizationApiClient;
    private readonly bool _respectServiceCode;

    protected readonly SecurityContext SecurityContext;
    protected readonly ILogger Logger;

    protected AuthorizationFunctionBase(ILoggerFactory loggerFactory, AuthorizationApiClient authorizationApiClient, SecurityContext securityContext, bool respectServiceCode = false)
    {
        Logger = loggerFactory.CreateLogger(GetType());
        _authorizationApiClient = authorizationApiClient;
        SecurityContext = securityContext;
        _respectServiceCode = respectServiceCode;
    }

    protected async Task<IActionResult> RunHandler(HttpRequest httpRequest, TRequest request)
    {
        try
        {
            Logger.LogInformation("C# HTTP trigger function processed a request.");

            if (!_respectServiceCode || !_authorizationApiClient.CheckIdentityRespectingCode(request.Identity))
            {
                return new UnauthorizedResult();
            }

            SecurityContext.InitService();
            return await ExecuteSuccessful(httpRequest, request);
        }
        catch (UnauthorizedException e)
        {
            return new UnauthorizedObjectResult(e.Message);
        }
        catch (ConcurrencyException e)
        {
            Logger.LogError(e, "Too many requests.");
            return new StatusCodeResult((int)ConcurrencyException.StatusCode);
        }
        catch (CacheItemNotFoundException e)
        {
            Logger.LogWarning(e, "Cache item not found.");
            return new StatusCodeResult((int)CacheItemNotFoundException.StatusCode);
        }
        catch (Exception e)
        {
            Logger.LogError(e, "Error executing the function.");
            return new StatusCodeResult(500);
        }
    }

    protected abstract Task<IActionResult> ExecuteSuccessful(HttpRequest httpRequest, TRequest request);
}

public abstract class AuthorizationFunctionBase<TRequest, TResponse> : AuthorizationFunctionBase<TRequest>
    where TRequest : IRequestWithIdentity
{
    protected AuthorizationFunctionBase(ILoggerFactory loggerFactory, AuthorizationApiClient authorizationApiClient, SecurityContext securityContext, bool respectServiceCode = false)
        : base(loggerFactory, authorizationApiClient, securityContext, respectServiceCode)
    {
    }

    protected override async Task<IActionResult> ExecuteSuccessful(HttpRequest httpRequest, TRequest request)
        => new OkObjectResult(await Execute(httpRequest, request));

    protected abstract Task<TResponse> Execute(HttpRequest httpRequest, TRequest request);
}
