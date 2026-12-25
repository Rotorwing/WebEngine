class SMAAEdgeEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultSMAAEdgeEffectShader']);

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
        };

        this.inputTexture;
        this.outputTexture;
    }

    setup(sourceTexture, destinationTexture){
        this.inputTexture = sourceTexture;
        this.outputTexture = destinationTexture;

        this.addTextureViewBinding(0);

        this._build();
    }

    _build(){
        this.setTextureView(0, this.inputTexture.view);
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._buildBindGroup();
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