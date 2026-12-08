class SMAAEdgeEffect extends Effect {
    constructor(name, engine) {
        super(name, engine, ShaderStore.getShader("SMAAEdgeEffectShader"));

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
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
    
    setup(sourceTexture, destinationTexture){
        const device = this._engine.device;

        this._addInputTexture("input", 0, sourceTexture, null);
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