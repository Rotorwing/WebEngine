class AlphaOverEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultAlphaOverEffectShader']);

        this.renderDescriptor = {
            label: 'AlphaOverEffectRenderDescriptor',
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

        this.baseTexture = undefined;
        this.topTexture = undefined;
        this.destinationTexture = undefined;
    }

    setup(deferredTexture, forwardTexture, destinationTexture){
        this.baseTexture = deferredTexture;
        this.topTexture = forwardTexture;
        this.destinationTexture = destinationTexture;
        this.addTextureViewBinding(0);
        this.addTextureViewBinding(1);
        this._build();
    }
    _build(){
        console.log(this.baseTexture.view, this.topTexture.view, this.destinationTexture.view);
        this.setTextureView(0, this.baseTexture.view);
        this.setTextureView(1, this.topTexture.view);
        this.renderDescriptor.colorAttachments[0].view = this.destinationTexture.view;

        this._buildBindGroup();
    }
}