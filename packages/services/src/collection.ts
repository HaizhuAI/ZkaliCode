import { ProxyChannel, type IChannelServer } from "@zcode/rpc";
import type { ServiceDescriptor } from "./descriptors.js";
import { ICuaPermissionService } from "./cua-permission-broker/cuaPermissionService.js";
import { ICredentialService, scopeCredentialServiceForRpc } from "./credential/credential.js";

export interface ServiceExposurePolicy {
  readonly allowedChannels?: ReadonlySet<string>;
  /** 仅本机 Desktop MessagePort 的发布点可显式开启；网络/远端发布默认拒绝。 */
  readonly credentialStoreRecovery?: "local-desktop";
  readonly localWindowControl?: boolean;
}

/**
 * ServiceCollection — 服务注册中心
 *
 * 服务端用来注册服务实例，并自动暴露到 ChannelServer。
 */
export class ServiceCollection {
  private readonly _services = new Map<string, unknown>();

  register<T>(descriptor: ServiceDescriptor<T>, instance: T): this {
    this._services.set(descriptor.channelName, instance);
    return this;
  }

  get<T>(descriptor: ServiceDescriptor<T>): T {
    const instance = this._services.get(descriptor.channelName);
    if (!instance) {
      throw new Error(`Service not registered: ${descriptor.channelName}`);
    }
    return instance as T;
  }

  getOptional<T>(descriptor: ServiceDescriptor<T>): T | undefined {
    return this._services.get(descriptor.channelName) as T | undefined;
  }

  /** 将所有已注册的服务自动暴露为 channel */
  exposeOnChannelServer(
    server: IChannelServer,
    overrides: ReadonlyMap<string, unknown> = new Map(),
    exposurePolicy?: ServiceExposurePolicy,
  ): void {
    for (const [channelName, instance] of this._services) {
      if (exposurePolicy?.allowedChannels && !exposurePolicy.allowedChannels.has(channelName))
        continue;
      let selected = overrides.get(channelName) ?? instance;
      // 手机端同样能访问原 CUA 权限频道。管理策略和本机记录仅向本机 MessagePort 发布。
      if (channelName === ICuaPermissionService.channelName && !exposurePolicy?.localWindowControl) {
        const cua = selected as ICuaPermissionService;
        selected = {
          getStatus: (...args: Parameters<typeof cua.getStatus>) => cua.getStatus(...args),
          restartHelper: (...args: Parameters<typeof cua.restartHelper>) => cua.restartHelper(...args),
        };
      }
      const exposed =
        channelName === ICredentialService.channelName
          ? scopeCredentialServiceForRpc(
              selected as ICredentialService,
              exposurePolicy?.credentialStoreRecovery === "local-desktop",
            )
          : selected;
      server.registerChannel(
        channelName,
        ProxyChannel.fromService(exposed as Record<string, unknown>),
      );
    }
  }
}
