class SMAACalculationEffect extends Effect {
    constructor(name, engine) {
        super(name, engine, ShaderStore.getShader("SMAACalculationEffectShader"));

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
    
    setup(edgeTexture, destinationTexture, areaTexture, searchTexture, sharedUniforms){
        const device = this._engine.device;

        this.addUniform("screen", 0, 4, sharedUniforms);

        this._addInputTexture("edges", 1, edgeTexture, edgeTexture.sampler);
        this._addInputTexture("area", 3, areaTexture, areaTexture.sampler);
        this._addInputTexture("search", 5, searchTexture, searchTexture.sampler);
        this._addOutputTexture("output", 0, destinationTexture);


        this._build();
    }

    renderWithPass(passEncoder, engine, globalBindGroup=null, vertexIndex=0, alterPass=null, callOnRender=true){
        super.renderWithPass(passEncoder, engine, null, vertexIndex, alterPass, callOnRender);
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