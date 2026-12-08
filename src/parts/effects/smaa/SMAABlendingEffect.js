class SMAABlendingEffect extends Effect {
    constructor(name, engine) {
        super(name, engine, ShaderStore.getShader("SMAABlendingEffectShader"));

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 0.0],
                loadOp: 'clear',
                storeOp: 'store',
                depthReadOnly: true,
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthClearValue: 1,
            //     depthLoadOp: 'clear',
            //     depthStoreOp: 'store',
            // },
        };

    }
    
    setup(blendTexture, sourceTexture, destinationTexture, sharedUniforms){
        const device = this._engine.device;

        this.addUniform("screen", 0, 4, sharedUniforms);

        const colorSampler = this._engine.device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            addressModeU: 'clamp-to-edge',
            addressModeV: 'clamp-to-edge',
        });

        this._addInputTexture("input", 1, sourceTexture, colorSampler);
        this._addInputTexture("blend", 3, blendTexture, blendTexture.sampler);
        this._addOutputTexture("output", 0, destinationTexture);


        this._build();
    }

    computeWithPass(passEncoder, engine, globalBindGroup=null, vertexIndex=0, alterPass=null, callOnRender=true){
        super.computeWithPass(passEncoder, engine, null, vertexIndex, alterPass, callOnRender);
    }

    onRender(engine){
        super.onRender(engine);

        this.renderDescriptor.colorAttachments[0].view = this.outputTextures["output"].view;
    }

    onResize(engine){
        this.renderDescriptor.colorAttachments[0].view = this.outputTextures["output"].view;
        this._build();
    }
}