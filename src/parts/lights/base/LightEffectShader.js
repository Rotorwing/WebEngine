class LightEffectShader extends EffectShader {
    constructor(label, code){
        super(label, code);

        this.pipelineSettings.fragment.targets = [
            {
                format: "rgba16float",
                blend: {
                    color: { srcFactor: "one", dstFactor: "one", operation: "add" },
                    alpha: { srcFactor: "one", dstFactor: "one", operation: "add" },
                },
            },
        ]

        this.pipelineSettings.depthStencil = {
            depthWriteEnabled: false,
            depthCompare: 'always',
            format: 'depth24plus-stencil8',
            stencilFront: { compare: "not-equal", failOp: "keep", depthFailOp: "keep", passOp: "keep" },
            stencilBack:  { compare: "not-equal", failOp: "keep", depthFailOp: "keep", passOp: "keep" },
            // stencilFront: { compare: "always", failOp: "keep", depthFailOp: "keep", passOp: "keep" },
            // stencilBack:  { compare: "always", failOp: "keep", depthFailOp: "keep", passOp: "keep" },
        }
    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
            label: "Local Bind Group Layout",
            entries: [
                BindGroupLayouts.Texture2D(0), // deferredTarget0
                BindGroupLayouts.Sampler(1),   // deferredTarget0 Sampler

                BindGroupLayouts.Texture2D(2), // deferredTarget1
                BindGroupLayouts.Sampler(3),   // deferredTarget1 Sampler

                BindGroupLayouts.Texture2D(4), // deferredTarget2
                BindGroupLayouts.Sampler(5),   // deferredTarget2 Sampler

                BindGroupLayouts.TextureDepth2D(6), // depthTexture
            ]
        });

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "Composite Pipeline Layout",
            bindGroupLayouts: [
                WebEngine.sceneBindGroupLayout,     // @group(0)
                this.localBindGroupLayout          // @group(1)
            ]
        });

    }
}

// const defaultPointLightShader = new PointLightShader('defaultPointLightShader');

// ShaderStore.addShader(defaultPointLightShader);
