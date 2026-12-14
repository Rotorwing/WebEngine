class BindGroupLayouts{

    static GlobalUniformBuffer(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        // Any Global buffer specific changes here changes here
        _args = BindGroupLayouts.ReadOnlyStorage(binding, _args);
        return _args;
    }

    static ReadOnlyStorage(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'buffer', {});
        BindGroupLayouts.maySet(_args.buffer, 'type', "read-only-storage");
        return _args;
    }

    static Texture2D(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'texture', {});
        BindGroupLayouts.maySet(_args.texture, 'sampleType', 'float');
        BindGroupLayouts.maySet(_args.texture, 'viewDimension', '2d');
        BindGroupLayouts.maySet(_args.texture, 'multisampled', false);
        return _args;
    }
    static TextureDepth2D(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'texture', {});
        BindGroupLayouts.maySet(_args.texture, 'sampleType', 'depth');
        BindGroupLayouts.maySet(_args.texture, 'multisampled', false);
        return _args;
    }
    static TextureDepth2DArray(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'texture', {});
        BindGroupLayouts.maySet(_args.texture, 'sampleType', 'depth');
        BindGroupLayouts.maySet(_args.texture, 'viewDimension', '2d-array');
        BindGroupLayouts.maySet(_args.texture, 'multisampled', false);
        return _args;
    }
    static Texture2DArray(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'texture', {});
        BindGroupLayouts.maySet(_args.texture, 'sampleType', 'float');
        BindGroupLayouts.maySet(_args.texture, 'viewDimension', '2d-array');
        BindGroupLayouts.maySet(_args.texture, 'multisampled', false);
        return _args;
    }

    static TextureStorage2D(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'storageTexture', {});
        BindGroupLayouts.maySet(_args.storageTexture, 'access', "write-only");
        BindGroupLayouts.maySet(_args.storageTexture, 'format', "r32float");
        BindGroupLayouts.maySet(_args.storageTexture, 'viewDimension', "2d");
        return _args;
    }
    static TextureStorage2DArray(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'storageTexture', {});
        BindGroupLayouts.maySet(_args.storageTexture, 'access', "write-only");
        BindGroupLayouts.maySet(_args.storageTexture, 'format', "r32float");
        BindGroupLayouts.maySet(_args.storageTexture, 'viewDimension', "2d-array");
        return _args;
    }

    static Sampler(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'sampler', {});
        BindGroupLayouts.maySet(_args.sampler, 'type', 'filtering');
        return _args;
    }
    static DepthSampler(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'sampler', {});
        BindGroupLayouts.maySet(_args.sampler, 'type', 'non-filtering');
        return _args;
    }

    static Uniform(binding, args){
        let _args = BindGroupLayouts.Universal(binding, args);
        BindGroupLayouts.maySet(_args, 'visibility', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
        BindGroupLayouts.maySet(_args, 'buffer', {});
        BindGroupLayouts.maySet(_args.buffer, 'type', "uniform");
        return _args;
    }

    static Universal(binding, args){
        let _args = args ?? {}
        _args.binding =  binding;
        return _args;
    }

    static maySet(args, param, value){
        args[param] = args[param] ?? value;
    }

}