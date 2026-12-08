class StorageTextureArray extends TextureBase {
    constructor(name, size, format, engine, filterMode = 'linear', wrapMode = 'repeat', mipmaps = false) {
        
        super(engine, {
            label: name,
            size: [size.width, size.height, size.layers],
            format: format,
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING
        }, mipmaps);

        this.layerCount = size.layers

        this.viewDescriptor = {...this.viewDescriptor, ...{
            dimension: '2d-array',
            baseArrayLayer: 0,
            arrayLayerCount: this.layerCount,
            baseMipLevel: 0,
            mipLevelCount: 1,
        }};

        // if (filterMode.constructor.name === 'GPUSampler'){
        //     this.sampler = filterMode;
        // }else{
        //     // console.log("filterMode", filterMode, "wrapMode", wrapMode, "mipmaps", mipmaps);
        //     this.sampler = engine.device.createSampler({
        //         magFilter: filterMode,
        //         minFilter: filterMode,
        //         mipmapFilter: mipmaps ? filterMode : 'nearest',
        //         maxAnisotropy: mipmaps ? (filterMode === 'linear' ? 8 : 1) : 1,
        //         addressModeU: wrapMode,
        //         addressModeV: wrapMode,
        //     });
        // }

        this.build();
    }
}